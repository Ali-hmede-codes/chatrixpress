# ChatrixPress

Planning and implementation for an Arabic, right-to-left news and press website.

> **Status:** backend and public frontend implemented locally; Docker/Compose/Caddy VPS assets, an automatic `setup.sh`, and an `update.sh` are present. Cloudflare verification, off-site backup automation, restore drill, and the full launch test matrix are still pending. See [`docs/23-implementation-review.md`](docs/23-implementation-review.md) for the implementation review and [`DEPLOYMENT.md`](DEPLOYMENT.md) for VPS deployment.
> **Plan date:** 18 December 2026.
> **Source brief:** `C:\Users\ABD Laptop\Downloads\arabic-press-ai-brief (1).md` (normalized in [`docs/00-project-brief.md`](docs/00-project-brief.md)).

## Start here

1. [`docs/README.md`](docs/README.md) - documentation map and reading order.
2. [`docs/00-project-brief.md`](docs/00-project-brief.md) - requirements, defaults, and resolved conflicts.
3. [`docs/01-ai-working-agreement.md`](docs/01-ai-working-agreement.md) - how an AI builder must work, verify, and update these docs.
4. [`docs/02-architecture.md`](docs/02-architecture.md) - system shape and request flows.
5. [`docs/15-roadmap-and-backlog.md`](docs/15-roadmap-and-backlog.md) - backend-first build order.
6. [`docs/23-implementation-review.md`](docs/23-implementation-review.md) - what is verified, what changed, and what remains.
7. [`docs/24-frontend-editorial-redesign.md`](docs/24-frontend-editorial-redesign.md) - editorial frontend pass (light news ticker, author pages, article redesign/video, social icons).
8. [`docs/adr/0009-public-author-pages-and-article-video.md`](docs/adr/0009-public-author-pages-and-article-video.md) - owner scope extension for public authors and article video links.
9. [`DEPLOYMENT.md`](DEPLOYMENT.md) - GitHub repository, fresh-VPS setup, updates, rollback, and operations.
10. [`docs/25-webhooks.md`](docs/25-webhooks.md) - send breaking news, new articles and news briefs to WhatsApp or any other system.
11. [`docs/26-ads.md`](docs/26-ads.md) - add your own ads, or turn on AdSense or optAd360.

## Implementation and local quick start

The application lives in [`backend/`](backend/). It contains Next.js 16, Payload CMS 3.97, PostgreSQL, the Arabic RTL public site, the admin panel, permissions, search, tags, editorial features, the scheduled publish job runner, and staff draft preview.

```bash
cd backend
npm install
# create backend/.env from backend/.env.example and set local database/media values
npm run migrate      # apply all committed migrations to a fresh database
npm run seed         # dev/test only; refuses to run with NODE_ENV=production
npm run dev          # public site + /admin
```

For owner browsing and performance checks, use the production server instead of the development server:

```bash
cd backend
npm run build
npm run start        # production mode; default http://localhost:3000
```

`npm run dev` compiles each route on first visit and is intentionally slower; use it while editing code, not for judging site speed. The homepage read path was also optimized on 20 Dec 2026 (request memoization, parallel queries, combined pinned query, reused latest results) — see [`docs/09-caching-and-performance.md`](docs/09-caching-and-performance.md).

Checks:

```bash
cd backend
npm run typecheck
npm test                         # unit tests
npm run build                    # no database content required at build time
npm run test:int                 # needs the app running + seeded PostgreSQL
```

The full production checklist remains [`docs/17-checklists.md`](docs/17-checklists.md). Do not deploy production until the deployment, Cloudflare, backup/restore, and security gates there are complete.

## Deploy to a VPS

The repository includes a Docker Compose stack (PostgreSQL, Next.js app, Caddy) plus `setup.sh` and `update.sh`. On an Ubuntu/Debian VPS:

```bash
sudo apt-get update
sudo apt-get install -y git
sudo git clone https://github.com/Ali-hmede-codes/chatrixpress.git /srv/chatrixpress/app
cd /srv/chatrixpress/app
sudo bash setup.sh
```

After the one-time setup, deploy new commits with:

```bash
cd /srv/chatrixpress/app
sudo bash update.sh
```

The scripts install Docker and all host dependencies from scratch, generate production secrets, apply migrations, create the first admin, configure automatic HTTPS with Caddy, and preserve the database and media across updates. If the VPS already runs nginx, set `WEB_SERVER_MODE=nginx` and ChatrixPress skips Caddy, exposes the app only on a loopback port, and writes Nginx + CloudPanel reverse-proxy snippets. Read [`DEPLOYMENT.md`](DEPLOYMENT.md) first, especially the note about existing nginx/apache servers on ports 80/443.

The GitHub repository is currently private, so the VPS clone needs GitHub authentication (deploy key or token); [`DEPLOYMENT.md`](DEPLOYMENT.md) shows both options. Do not run the setup on a VPS that already serves another site on ports 80/443 until you decide whether to stop it or add an nginx reverse-proxy.

## Decisions the reader must know first

These differ from, or add to, the original brief. Each is recorded as an ADR and a conflict resolution.

| Topic | Decision | Why |
| --- | --- | --- |
| Media storage | **Local persistent storage on the Contabo VPS** (host directory mounted into the app container). No S3 adapter at launch. | Explicit user change from the brief's Object Storage plan. |
| Off-site backup | **Mandatory**: nightly encrypted `restic` snapshot of the PostgreSQL dump **and** the local media directory to a private S3-compatible bucket. | Local media is lost with the VPS. The brief's old backup story no longer protects media. |
| Public page cache | **Cloudflare edge cache in front of a dynamic Next.js origin** in v1. No Next.js ISR/page cache for public HTML. | Keeps the app container stateless, keeps Docker builds DB-free, and survives a second app replica later. |
| Author publishing | Authors can edit their own articles, but **every author write is draft-only** by default. An admin can turn on direct publishing for authors in the site settings (ADR-0037). | Meets the brief's permission rules without losing post-publish edits. |
| Arabic URLs | Article URL is `/article/{id}/{arabic-slug}`; slugs preserve Arabic (no transliteration). The numeric ID is the stable key; wrong/missing/extra/leading-zero variants 308 to the exact encoded canonical path. | Owner-requested shape, Arabic-first URLs, and links keep working if the title or slug changes. |
| Modular features | Typed feature modules under `src/features/<key>/` with an admin-managed `feature-flags` global (public behavior only, never security/schema) and a documented removal contract. | Every optional feature can be switched off or removed safely without touching core. |
| Hashtags and tag hubs | Managed `tags` collection (Arabic slug, hidden normalized key, description, aliases) instead of free-text tags; the article hashtag input suggests existing tags and resolves key/alias matches before creating a new one; `/tag/{slug}` hubs are indexable only with a description and >=3 published articles. | Real editorial keyword control without thin/duplicate tag pages. |
| Design presets | Admin picks curated presets (`classic`/`modern`/`bold`, font pairing, density, header, card style) from allowlisted tokens; optional validated primary/secondary color pickers override the brand colors; no raw CSS/HTML/font uploads. | Owner can change the look safely without a theme builder; custom brand colors are validated for contrast (ADR-0008, ADR-0017). |
| Homepage section designs | Each homepage category section selects `cards` or one of six owner reference layouts (`featureListCards`, `mixedMedia`, `pressPanels`, `videoMosaic`, `documentary`, `podcastCarousel`) with optional side categories; all use existing categories/articles and design tokens. New designs own automatic article counts (8/8/6/5/4/5), while `cards` keeps a manual count. Video articles — including articles with inline video blocks — show a non-interactive play badge; the card opens the article normally, where the video can be watched. | Owner supplied six section designs and wanted each usable independently without a page builder, with automatic counts and a clear video indicator on cards (ADR-0011). |
| Homepage top layout | The homepage top defaults to three columns: main story and "على مدار الساعة" in the wide middle, large and small stories on both sides, and a preview card on mouse hover (stacked on phones, middle first, small stories in pairs). Stories rise into place on scroll, and while the page loads its pictures and titles show as shimmering placeholders, except on phones. The previous lead-list design stays as an admin option: main story as the large feature, three "أخبار أخرى" rows, four cards below, with the restored "على مدار الساعة" ticker as a left rail beside it on desktop (stacked below at ≤1100px). The top lead articles are automatic: newest published articles from all categories, up to 8; the old manual main/secondary story controls were removed. A `classic` admin option keeps the previous hero, ticker rail, and "أخبار أخرى" strip. | Owner asked the first big article and "أخبار أخرى" area to match the supplied reference, then asked for the ticker back on the left and an automatic all-category top lead (ADR-0012, ADR-0013, ADR-0019), and later for a three-column reference with the ticker in the middle. |
| Manual breaking headlines | One admin-only **الأخبار العاجلة** page lets editors add short headlines, **عاجل** or normal, with an optional link and one image or video; no article is needed. The same rows feed both the top breaking bar and the "على مدار الساعة" ticker, and each row disappears automatically after 24 hours. | Owner wanted one admin section for breaking news/ticker headlines (ADR-0013, ADR-0014), automatic 24-hour expiry (ADR-0018), and normal news with media (ADR-0035). |
| Header category navigation | Top-level categories are pulled automatically (maximum 8, remainder in **المزيد**) with recursive parent/child dropdowns on desktop and nested accordions on mobile. Header settings choose categories before/after manual links or categories only; each category's order field controls its position; duplicate manual category links are hidden. | Owner asked for an automatic, controllable category header with parent/child dropdowns and a **المزيد** overflow menu on every screen (ADR-0025). |
| Editorial trending and tools | "رائج الآن" on the homepage and `/trending` fills by hand, automatically, or both (default), chosen in the homepage settings; the automatic ranking uses freshness, breaking, featured and busy topics (ADR-0034); article types, SEO preview/checklist, duplicate-as-draft. **No view/like/reaction counters or engagement tracking.** | Editor-chosen prominence and practical writing tools, with no reader tracking. |
| Public authors and article video | `/authors` directory + `/author/{id}/{name-slug}` profiles with works, linked bylines and author rails; simple unboxed author cards and open author profile headers with plain avatars, names, roles, bios and arrow CTAs; article video by URL (YouTube/Vimeo/direct HTTPS) or direct upload to the local `videos` collection with a click-to-play player. Users REST stays private. | Owner-requested author visibility and video support without exposing account data; the image-only `media` pipeline stays separate (ADR-0009, ADR-0010, ADR-0026). |
| Simpler article editor | Tabbed content/advanced/SEO form with cover, category, tags and video in a side column, automatic excerpt/related articles/slug/date/SEO, free-form hashtag input with existing-tag suggestions and alias-aware reuse before creation, direct video upload, admin-only fields hidden from authors, legacy manual related field hidden. | Owner said the previous form was too detailed and asked for automatic related articles, custom hashtags, and direct video upload (ADR-0010, ADR-0025). |
| Admin shell | Plain Payload login form with only the site-name wordmark; custom grouped navigation and dashboard; API tab/view hidden on every collection and global; iPhone-style field switches; authors see only Articles while other admin content routes redirect to Articles; sidebar on desktop (collapsible to icons), drawer on tablets, bottom tab bar on phones; list tables turn into cards when space is tight; less-used settings sit under collapsed advanced groups; Media opens as an image-card gallery, Categories/Tags as cards, Videos as play cards, Users/Pages as cards with role/status badges, Forms/Form Submissions/Redirects as cards, and Search Index as cards with the preserved إعادة الفهرسة action, each list with a table toggle that preserves bulk actions; Homepage/Breaking News/Header/Footer rows show meaningful Arabic labels and start collapsed; the user public-profile group is collapsed; the article editor shows live word/character/reading stats and a larger writing area, with alignment/indent rendered on public articles; relation pickers keep their selectable tables; admin/browser titles follow `site-settings.siteName`. | Owner asked for a simple login, to remove the clickable API surface, sync the admin name with the site, and then a custom, easier admin with simpler settings delivered tab by tab, and finally one simple design for all screen sizes (ADR-0020, ADR-0021, ADR-0022, ADR-0023, ADR-0024, ADR-0030). |
| SEO automation | Automatic effective metadata + one escaped JSON-LD `@graph` per page from real data (organization, website, page, breadcrumb, article subtypes, listings), sitemaps, Arabic canonicals. | Solid press SEO without manual schema work or fake structured data. |
| VPS deployment | Docker Compose (`postgres`, `app`, `caddy`, plus a tools-profile migrator) from Node 24 and PostgreSQL 18.7 images; automatic Let's Encrypt HTTPS via Caddy by default; optional `WEB_SERVER_MODE=nginx` for an existing nginx/CloudPanel host (app on `127.0.0.1:4100` + generated nginx snippet); `setup.sh` installs Docker and all host dependencies, generates secrets, migrates, and creates the first admin; `update.sh` pulls GitHub, dumps the DB, rebuilds, migrates, restarts, and checks health. | Owner asked to upload to GitHub and a fresh Linux VPS with automatic setup and multi-step updates; the target VPS already runs nginx serving another site, so coexistence mode was added (ADR-0027). |
| Webhooks | Admins add only a name and URL under **الربط الخارجي**; headlines (with their type, image or video) and newly published articles are pushed there as signed JSON with a ready `text`, retries and a delivery log. Admin-only, encrypted key, HTTPS and public addresses only. | Owner wants news sent on WhatsApp by an external system, safely and with any software (ADR-0033). |
| Ads | Admins add own ads (picture, link, start and end date) in 12 places on the homepage and article page, and may choose one network, AdSense or optAd360, for the places left empty. No network script loads until one is chosen (ADR-0036). | Owner wants to sell ads and choose a network simply. |
| News brief | **موجز الأخبار** gathers only «عاجل» headlines at fixed times (every 4 hours by default), optionally filtered by the admin's words, in a homepage timeline that readers swipe. The admin controls the words, interval, item limit, position, webhook sending and **refresh now**. Off by default (ADR-0038). | Owner wants an automatic brief that readers swipe through and other systems can receive. |
| Stories | **القصص**: pictures with a caption, or videos, in circles at the top of the homepage that open full screen with tap, hold and swipe. The homepage shows the 10 newest without a heading; the last circle, and a button after the last story, open `/stories` with all of them. Admins and authors add them; authors publish their own without review (ADR-0039). | Owner wants stories like Instagram. |
| Opening an article | A click opens the article **over the current page**: from the bottom on phones, on the left on big screens, with a button to the full article page. The address is the article's own, so sharing, refreshing and search engines use the full page (ADR-0040). | Owner wants to read without leaving the page. |
| Extra tooling | No Redis, no S3 adapter, no Sentry, no Import/Export plugin, no RSS, no video transcoding/thumbnails, no newsletter/comments, no reader accounts, no analytics scripts in v1. | Scope control; see the realistic schedule in [`docs/15-roadmap-and-backlog.md`](docs/15-roadmap-and-backlog.md). |

## Expanded v1 scope (owner-requested)

The owner expanded v1 after the original brief: Arabic-first URLs, managed hashtags/tag hubs, modular feature flags with safe removal, curated design presets, editorial trending and writing tools, full automatic SEO/schema graph, public author pages, and URL-based article video. Later owner requests added automatic header category navigation and hashtag reuse (ADR-0025). These are documented in [ADR-0005](docs/adr/0005-arabic-article-url-path.md)–[ADR-0009](docs/adr/0009-public-author-pages-and-article-video.md), [ADR-0025](docs/adr/0025-header-categories-and-hashtag-reuse.md), and docs [`19`](docs/19-modular-features-and-removal.md)–[`22`](docs/22-design-and-editorial-tools.md), [`24`](docs/24-frontend-editorial-redesign.md). They are part of v1 scope, not silently cut; honest timing is **15 working days / 3 weeks**, with **3-4+ weeks comfortable** or written sign-off on the cut list.

## Build sequence and current position

- **Scaffold, backend core, and feature modules:** implemented in `backend/` (see the review for verified behavior). Docker build and the local container stack are verified; Cloudflare and the production VPS launch are not yet evidenced.
- **Deployment skeleton:** present (`backend/Dockerfile`, `compose.yaml`, `Caddyfile`, `setup.sh`, `update.sh`, first-admin bootstrap, PostgreSQL pre-deploy dumps). Off-site backup timer/restic, Cloudflare setup, and restore drill are still pending.
- **Frontend, SEO, and launch hardening:** public routes, metadata/JSON-LD, sitemaps, search, contact, and preview exist; live Cloudflare cache tests, load test, restore drill, full browser e2e, and owner sign-off remain.

## Services

Default Caddy mode has three long-running Docker Compose services: `app`, `postgres`, `caddy`; `nginx` mode runs `app` + `postgres` and exposes the app on loopback for the host's nginx. The `migrator` image is a one-off Compose tools service used by setup/update. Backups are still local pre-deploy dumps; an off-site backup timer is not implemented yet.

## What is still not here

Off-site backup automation (restic/timer), Cloudflare zone configuration, production secrets, a restore drill, and full launch evidence. The Docker deployment assets, VPS bootstrap/update scripts, database migrations, and application source are present.
