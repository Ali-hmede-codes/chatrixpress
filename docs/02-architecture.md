# 02 - Architecture

**Status:** Decided.
**Related ADRs:** [`0001`](adr/0001-local-media-and-offsite-backups.md), [`0002`](adr/0002-cloudflare-edge-cache-with-dynamic-origin.md), [`0005`](adr/0005-arabic-article-url-path.md), [`0006`](adr/0006-modular-features-and-flags.md), [`0007`](adr/0007-managed-hashtags-and-tag-hub.md), [`0008`](adr/0008-curated-design-and-editorial-trending.md), [`0009`](adr/0009-public-author-pages-and-article-video.md).

## 1. Architecture in one page

One Next.js application serves both the public Arabic site and the Payload admin/API. It runs in a single `app` container. PostgreSQL runs in a `postgres` container with a named volume. Caddy runs in a `caddy` container and is the only origin process exposed to the internet (ports 80/443). Cloudflare proxies the domain and caches public pages, images, and static assets at its edge.

Uploaded media is stored on the VPS in a host directory mounted into the app container at `/data/media`. A host timer copies a compressed PostgreSQL dump and the media directory, encrypted, to a private S3-compatible bucket using restic.

```mermaid
flowchart LR
  subgraph Readers["Anonymous readers"]
    B[Phone / desktop browser]
    Bot[Googlebot / crawlers]
  end

  CF["Cloudflare edge\nDNS proxy, TLS, Cache Rules,\nrate limiting, purge target"]
  subgraph VPS["Contabo VPS - Ubuntu LTS"]
    Caddy["Caddy container\n:80/:443, TLS, reverse proxy,\nheaders, access logs"]
    App["Next.js standalone app container\npublic site + Payload admin + /api\n(dynamic rendering, no local page cache)"]
    DB[("PostgreSQL container\nnamed volume postgres_data")]
    Media[("Host directory\n/srv/chatrixpress/media\nmounted at /data/media")]
    Timer["Host systemd timer / cron\nnightly backup"]
  end
  Bucket[("Private S3-compatible bucket\nrestic repository")]

  B -->|HTTPS| CF
  Bot -->|HTTPS| CF
  CF -->|HTTPS Full strict| Caddy
  Caddy --> App
  App -->|SQL 5432 internal network| DB
  App <-->|read/write files| Media
  Timer -->|pg_dump via docker exec + restic backup| DB
  Timer -->|restic backup| Media
  Timer -->|HTTPS encrypted| Bucket
  App -. "Cache Purge API (server-side only)" .-> CF
```

### Components

| Component | Responsibility | Persistent state |
| --- | --- | --- |
| Cloudflare | TLS termination for readers, edge cache, purge target, login/form rate limiting, WAF/basic protection | Edge cache (rebuildable) |
| Caddy | Accept Cloudflare-origin HTTPS, route to `app:3000`, security headers, request body cap, access logs, block `/api/internal/*` from public internet (reserved; no public internal route exists in v1) | `caddy_data`/`caddy_config` volumes (certs, config) |
| Next.js + Payload `app` | Server-render public pages from Payload Local API; serve `/admin`; serve Payload REST under `/api`; image optimizer; metadata/sitemaps/robots; scheduled-publish job runner | None unique. Generated image optimizer cache is recreatable. Media is a mounted external directory. |
| PostgreSQL `postgres` | Content, users, sessions, jobs, search index, forms/submissions, redirects | Named volume `postgres_data` |
| Local media | Original uploads and Payload-generated image sizes | Host directory `/srv/chatrixpress/media` |
| Backup timer | Nightly dump + restic snapshot + prune | Local dump staging (2-3 days) and off-site bucket |

## 2. Why there is no separate backend API

Payload mounted inside Next at `/api` is the backend. The public site reads through Payload's **Local API** in server components. Readers consume HTML, not JSON. No separate Express/Nest server, no NextAuth/Auth.js, no Redis.

Payload REST remains available for the admin UI, previews, form submissions, and media/file delivery. Access control still applies. GraphQL is disabled in Payload config unless a future feature needs it; verify the exact config key at build time.

## 3. Public request flow

### 3.1 Cache hit (normal case)

1. Reader requests `https://<domain>/article/123/عنوان-الخبر` (percent-encoded on the wire per ADR-0005).
2. Cloudflare matches a Cache Rule: public HTML is eligible. No bypass cookie/query is present. Cached copy exists.
3. Cloudflare serves the response. Caddy, Next, and PostgreSQL are not contacted.
4. `cf-cache-status: HIT` is expected. Browser receives HTML with canonical/OG/JSON-LD already rendered.

### 3.2 Cache miss or after purge

1. Cloudflare forwards to Caddy with HTTPS (Full strict).
2. Caddy proxies to `app:3000`, adding security headers.
3. Next.js server component decodes the route params, parses the numeric article ID, and queries Payload Local API with `overrideAccess: false` (published-only access applies) and limited depth. Feature wrappers read flags from the request-memoized flag helper before rendering optional slots.
4. If the requested path is not byte-identical to the canonical encoded `/article/{id}/{current-slug}` (wrong/missing/old slug, leading-zero ID, or extra segments), the response is a permanent redirect to that canonical path (see [`07-seo-and-redirects.md`](07-seo-and-redirects.md); Next `permanentRedirect` uses 308; Google treats 308 like 301).
5. If the article is not published or missing, check Redirects plugin entries; otherwise render the Arabic 404 with status 404.
6. Render `generateMetadata`, JSON-LD, and HTML. `proxy.ts` sets `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=60` for eligible anonymous public HTML. Draft-mode/staff cookies get `private, no-store`.
7. Cloudflare stores the response for up to 300 seconds (and purges it earlier on publish). Browser may revalidate on next navigation.

**Important:** public page reads are dynamic on the origin by design. See ADR-0002. No Next.js ISR cache is used for public HTML in v1.

### 3.3 Scheduled publishing flow

1. Admin schedules publish/unpublish in the article editor (Payload drafts/schedulePublish).
2. Payload creates a job in PostgreSQL.
3. The app's single `jobs.autoRun` runner (every minute, queue `default`) executes the job. Only one app replica may run `autoRun` in v1. `src/instrumentation.ts` initializes Payload with `cron: true` at server startup, so jobs run even before the first admin/API request; Payload's own API/admin request initializer would otherwise start the cron lazily.
4. Payload updates the main document (`_status: 'published'`), triggering the article `afterChange` hook.
5. The hook checks whether publicly visible state changed (published now, was published, slug changed, category changed, breaking/featured/trending changed, tags changed, related changed, or deleted). Category changes, tag metadata changes, design-settings saves, and feature-flag saves call `purgeEverything()` instead because they can affect site-wide navigation or chrome. See [`09-caching-and-performance.md`](09-caching-and-performance.md).
6. The hook calls the Cloudflare purge utility with the affected absolute URLs. On success, the next reader request misses cache and renders fresh content. On failure, the error is logged; the 300-second edge TTL bounds staleness.

### 3.4 Author draft edit flow

1. Author saves an article. A `beforeOperation` guard forces author writes to draft-only mode and blocks `_status: 'published'`; `author` is set from the session.
2. Payload writes a draft version; the published document (if any) is unchanged. No public cache purge occurs because nothing public changed.
3. Admin opens the article in admin, sees the pending draft, previews it (preview bypasses CDN cache), and publishes.
4. Publish triggers the purge path above.

Details and fallback behavior: [`05-permissions.md`](05-permissions.md) and ADR-0003.

### 3.5 Login flow

1. Staff open `/admin`, which is not cached by Cloudflare and is rate-limited at the login endpoint.
2. Payload authenticates with its own session cookie (`HttpOnly`, `Secure` in production, `SameSite=Lax`, custom prefix). No NextAuth.
3. Cloudflare bypass rules ensure any request carrying the staff cookie is not served from public cache.
4. Failed attempts are limited by Cloudflare rate limiting and Payload's `maxLoginAttempts`/`lockTime` lockout.

### 3.6 Media upload and delivery flow

1. Staff upload an image in admin. Payload validates type/size, stores the original at `/data/media`, and `sharp` generates configured image sizes.
2. Public HTML uses relative media URLs `/api/media/file/{filename}` (sizes use their generated filenames). `next/image` rewrites them to `/_next/image?url=...&w=...&q=...`; Next's optimizer reads through the internal handler and serves WebP for browsers that support it (AVIF is deferred; see the caching doc).
3. Readers request `/_next/image?...` and/or `/api/media/file/...` through Cloudflare. Media cache rules allow GET/HEAD only and cache at the edge for a long TTL. Next image optimizer cache on the origin is recreatable.
4. Because images are public, `/api/media/file/` is explicitly allowed in `robots.txt` while the rest of `/api/` is disallowed.

Full design: [`10-media-storage.md`](10-media-storage.md).

### 3.7 Contact form flow

1. Contact page is a normal cached public page with a Form Builder form rendered server-side.
2. Submission is a `POST` to Payload's form submission endpoint (or a server action that creates a submission with validated fields); POST is never cached.
3. Cloudflare rate limiting and Caddy body limits protect the endpoint. Payload access allows public `create` on submissions only; `read`/`update`/`delete` are admin-only.
4. Admin views submissions under Forms/Form Submissions. Optional SMTP notification is environment-driven; if SMTP is not configured, submissions are still stored.

### 3.8 Redirects flow

- Article old-slug request: explicit `/article/[id]/[[...slug]]` route resolves by ID and redirects 308 to the canonical encoded slug (see ADR-0005).
- Tag old-slug: tags have no numeric ID; a tag slug change makes the old `/tag/...` path 404 after cache purge unless the admin adds a Redirects row old → new.
- Changed page/category/arbitrary URL: the router falls through to a resolver that checks the `redirects` collection. Redirects are real HTTP redirects and are resolved at the origin (cached 3xx responses are purged when the redirect row changes).
- Unknown URL: Arabic 404.

### 3.9 Modular features, flags, and design settings

- Feature modules live under `src/features/<key>/` and register through one typed registry; optional modules are gated by the database-stored `feature-flags` global (public read, admin-only update; [`19`](19-modular-features-and-removal.md)). Flags hide public routes/slots and are never used as authorization; data and admin fields remain so toggling off then on is non-destructive.
- The core platform (articles, auth/roles, media, categories, pages, header/footer/site-settings, redirects, SEO/sitemaps/robots, scheduled publishing, Cloudflare purge, backups) is not toggleable.
- Root layout reads the memoized `design-settings` global (allowlisted preset keys) and applies CSS variables plus `data-*` attributes. There is no arbitrary CSS/HTML from admin. Saves and flag toggles call `purgeEverything()`.

### 3.10 Public authors and article video

- Users remain an auth collection with private REST reads. `/authors` and `/author/{id}/{name-slug}` are public server-rendered pages backed by `lib/authors.ts`, which uses the Local API with `overrideAccess: false` and a server-only `publicAuthorLookup` context narrow enough to project only public profile fields. Public article reads expose the author relationship id for byline links.
- Author pages and profile changes are cached at Cloudflare like other public HTML; profile changes purge the directory, homepage, sitemap, old/new author URL, and authored article pages.
- Article video is rendered by a click-to-play facade: an optional uploaded `videoFile` (local `videos` collection under the media root) or an external `videoUrl`, and the same sources in a validated `videoEmbed` block inside article text. Images still use the separate `media` collection; no arbitrary iframe/HTML block is allowed (ADR-0009, ADR-0010).

## 4. Data and trust boundaries

| Boundary | Rule |
| --- | --- |
| Internet -> Cloudflare -> Caddy | Only ports 80/443 open. Origin accepts Cloudflare-proxied HTTPS. Caddy blocks `/api/internal/*` (reserved prefix) and oversize bodies. |
| Caddy -> app | App port 3000 is internal to the Compose network, not published on the host. |
| app -> postgres | Internal Compose network, password-authenticated, no published port in production. |
| app -> media | Mounted read/write host directory. Only the app container and host backup process access it. |
| app -> Cloudflare API | Server-side only, using a scoped Zone Cache Purge token in env. Never exposed to the browser. |
| public pages -> Payload | Local API with `overrideAccess: false`. Unauthenticated reads must resolve to published-only constraints. The only server-only public context exceptions are the narrow redirect resolver and public author projection. |
| admin -> Payload REST | Cookie-authenticated staff. Access rules + hooks enforce roles. Cloudflare bypass protects admin from shared cache. |
| backup timer -> bucket | Root-only env file with bucket credentials and restic password; private bucket, scoped keys. App container does not receive bucket credentials. |

## 5. Statelessness and scaling

### v1: single app container

The app container can be recreated at any time without losing content or media. Recreating it loses only the generated Next image cache, which repopulates on demand.

### Why the app is stateless with the chosen cache model

ADR-0002 keeps public HTML caching at Cloudflare instead of Next.js. If Next.js page ISR were used, each app replica would hold its own `.next` cache, and a publish purge would have to invalidate every replica. Cloudflare edge cache has one purge target regardless of app replica count.

### Path to a second app server

1. Run `app` on server B attached to the same PostgreSQL and shared media storage (or serve media from a small shared/object store later; local media currently pins app to one VPS).
2. Put both origins behind a load balancer or Cloudflare Load Balancer / tunnel.
3. Disable `jobs.autoRun` on server B so scheduled jobs run once. Only one instance handles backup? Backups stay on the DB host.
4. Cloudflare purge continues to work unchanged.
5. Media storage becomes the next constraint. Moving media to object storage is a separate ADR and migration; local media in v1 is a deliberate single-VPS trade-off.

A second **app** process on the same VPS/volume is possible for zero-downtime deploys only if `autoRun` remains single-instance. Keep v1 simple: one app replica.

## 6. Failure modes and behavior

| Failure | Impact | Mitigation |
| --- | --- | --- |
| Cloudflare purge API fails or token expires | Stale public page until edge TTL expires (target 5 minutes) | Hook logs error with paths; alert on repeated failures; manual purge runbook |
| Cloudflare is down | Site unreachable through the proxied hostname | Platform risk; keep origin-only fallback hostname documented for ops if needed |
| App container crashes | 502 until restart | `restart: unless-stopped`, healthcheck, uptime monitor |
| Postgres container crashes | App errors; cached public pages may still serve briefly | Restart policy, healthcheck, monitor, restore runbook |
| Media volume missing/unmounted | Uploads fail; images 404; image optimizer 404 | Mount check in health/runbook; monitor disk; backup restore test |
| Disk full | Uploads, DB writes, logs fail | Monitor disk at 75%/90%; log rotation; backup prune; media retention rule |
| Scheduled job runner duplicated on two app replicas | Possible duplicate job execution | Single runner v1; disable `autoRun` on extra replicas |
| Image optimizer cache wiped after deploy | Temporary extra origin work; pages still fast at Cloudflare | Expected; edge cache and media files unaffected |
| Accidental content overwrite | Lost content | Version history, nightly backups, pre-deploy DB dump |
| Owner loses restic password | Off-site backups unreadable | Store password in password manager + printed sealed copy; document in runbook |

## 7. Key architectural constraints

- One VPS, local media: horizontal scaling is limited by shared media. Do not promise multi-server high availability without a media migration.
- No Redis: sessions, jobs, rate-limit counters (Cloudflare), and content all live in PostgreSQL or at the edge.
- No S3 adapter: do not add `@payloadcms/storage-s3` in v1. Media backups are handled by restic.
- The app has no unique local state, so `docker compose up -d --force-recreate app` is safe for content.
- Cloudflare free-plan rules and purge limits are a hard dependency; a verification spike is the first task in the roadmap. If HTML edge caching cannot be confirmed on the account/plan, stop and revisit ADR-0002 before building further.

## 8. Directory and repository shape (planned)

The implementation will create something close to this. Exact file names follow the Payload Website template as installed at build time. Feature code stays in vertical slices; see [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md).

```text
ChatrixPress/
  docs/                         # this pack (exists now)
  src/
    app/
      (frontend)/
        layout.tsx              # <html lang="ar" dir="rtl">, design tokens/data attrs
        page.tsx                # home (sections assembled via registry slots)
        article/[id]/[[...slug]]/page.tsx
        category/[...path]/page.tsx
        tag/[slug]/page.tsx                 # thin wrapper; checks tags + tagPages
        tag/[slug]/page/[page]/page.tsx     # thin wrapper
        trending/page.tsx                   # thin wrapper; checks trending + trendingPage
        trending/page/[page]/page.tsx       # thin wrapper
        search/page.tsx
        [...slug]/page.tsx      # static pages + redirect check
        not-found.tsx
      robots.ts                 # /robots.txt
      sitemap.xml/route.ts      # /sitemap.xml (merges sitemap slot providers)
      news-sitemap.xml/route.ts # /news-sitemap.xml
      (payload)/
        admin/[[...segments]]/page.tsx
        api/[...slug]/route.ts
        layout.tsx
    features/
      registry.ts               # typed static registry + slot assembly
      types.ts                  # FeatureManifest, slot contracts
      tags/                     # collection, article field, key/slug hooks, chips, search norm, tests, REMOVAL.md
      tag-pages/                # tag hub route helpers, indexability, sitemap/schema providers, tests, REMOVAL.md
      trending/                 # fields registration, active helper, home section, badge, tests, REMOVAL.md
      search/                   # search plugin config, normalization glue, reindex, tests, REMOVAL.md
      contact-form/             # contact block gate/submission wrapper, tests, REMOVAL.md
      related-articles/         # automatic ranking block, tests, REMOVAL.md
      share-buttons/            # share row/copy button, tests, REMOVAL.md
      reading-time/             # reading-time helper/component, tests, REMOVAL.md
      breaking/                 # breaking markers/query, tests, REMOVAL.md
    collections/                # core collections: Users, Media, Categories, Articles, Pages
    globals/                    # core globals: Homepage, Header, Footer, SiteSettings, DesignSettings, FeatureFlags
    design/
      presets.ts                # allowlisted preset tokens/labels/defaults + contrast test helpers
    access/                     # shared access functions
    hooks/                      # purge contributors, slug, author, draft guards
    lib/
      arabic.ts                 # normalization, slugifyArabic, digits/dates
      urls.ts                   # canonical encoded URL builders/parsers
      cloudflare.ts             # purge client (URLs + purgeEverything)
      seo/                      # effective SEO, metadata, schema graph, audit helpers
      flags.ts                  # request-memoized feature flag reader
      design.ts                 # request-memoized design reader + CSS var helper
    components/                 # shared feature-neutral UI (ui/ primitives, cards, layout pieces)
    payload.config.ts
    proxy.ts                    # cache-control for anonymous public HTML
  tests/ or src/**/*.test.ts
  e2e/
  public/fonts or bundled font package
  Dockerfile
  compose.yaml
  compose.build.yaml (optional; only if a build-time DB step is ever introduced)
  Caddyfile
  scripts/backup.sh, restore.sh, deploy.sh, etc.
  .env.example
  README.md                     # implementation runbook (replaces/extends root README)
```

The template may place files slightly differently. Keep the ownership boundaries: every optional feature is a vertical slice with a manifest and removal note; shared code never imports optional feature UI directly; access rules and hooks stay near their collections; shared pure helpers live under `lib`; no database queries inside client components. Next.js route files remain thin wrappers under `src/app` because the App Router discovers routes by file path.
