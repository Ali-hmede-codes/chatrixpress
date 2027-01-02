# 03 - Tech stack, versions, and library budget

**Status:** versions checked on 18 Dec 2026. Re-check every version and config key at build time.
**Rule:** keep the dependency count small. A new package needs a named benefit, active maintenance, clear license, and compatibility with current Next.js and Payload.
**Repository note (23 Dec 2026):** the package-manager mismatch is resolved: `backend/package.json` declares `npm@10.9.2`, `package-lock.json` is committed, and the local/Docker install uses npm (`npm ci`). No `pnpm-lock.yaml` exists. The Docker implementation uses Node `24.22.3-bookworm-slim`; that image currently ships npm 11.19.1, while the workspace uses npm 10.9.2. Both are compatible with the lockfile.

## 1. Version snapshot (18 Dec 2026)

These are the latest versions observed in official registries on the plan date. They are **targets to verify and pin**, not permission to skip the re-check.

| Package / image | Observed version | License | Notes |
| --- | --- | --- | --- |
| `payload` | `3.97.0` | MIT | Node engine `^22.23.5 || ^24.22.3 || >=26.13.1` |
| `@payloadcms/next` | `3.97.0` | MIT | Peer Next: `>=15.2.9 <15.3.0 || >=15.3.9 <15.4.0 || >=15.4.11 <15.5.0 || >=16.4.5 <17.0.0` |
| `@payloadcms/db-postgres` | `3.97.0` | MIT | Peer `payload: 3.97.0` |
| `@payloadcms/richtext-lexical` | `3.97.0` | MIT | Peer React range includes `~19.2.9` and `^19.3.1` |
| `@payloadcms/translations` | `3.97.0` | MIT | Provides Arabic admin translations |
| `@payloadcms/ui` | `3.97.0` | MIT | Direct dependency for the custom hashtag admin field (`useField`, `useConfig`, field label/error/description components) |
| `@payloadcms/plugin-seo` | `3.97.0` | MIT | Installed v1 |
| `@payloadcms/plugin-search` | `3.97.0` | MIT | Installed v1, customized for Arabic |
| `@payloadcms/plugin-redirects` | `3.97.0` | MIT | Installed v1 |
| `@payloadcms/plugin-nested-docs` | `3.97.0` | MIT | Installed v1 |
| `@payloadcms/plugin-form-builder` | `3.97.0` | MIT | Installed v1, payment/upload fields disabled |
| `next` | `16.5.3` | MIT | Target `16.5.x`; template ships an earlier 16.4.x. Use latest patched 16.5.x, verify build |
| `react`, `react-dom` | `19.2.9` target (registry latest `19.3.1`) | MIT | Use template-compatible `19.2.9`; Payload peers allow it. Do not jump to 19.3.1 without testing |
| `typescript` | template-pinned 5.x line | Apache-2.0 | Registry latest is 7.1.2. Do not move to TS 7 during the v1 build unless Next/Payload toolchains confirm support; record the exact chosen 5.x version |
| `tailwindcss` | `4.3.5` | MIT | Template starts around 4.1.x; upgrade deliberately and verify shadcn/Tailwind v4 integration |
| `shadcn` CLI | `4.24.1` | MIT | Dev tool only, not a runtime dependency. Used for `migrate rtl` and adding components |
| `sharp` | `0.35.6` | Apache-2.0 | Image resizing for Payload and Next optimizer. Use one version; verify Payload compatibility |
| `@fontsource-variable/alexandria` | `5.3.1` | OFL-1.1 | Default font of titles, labels and menus; self-hosted like the others |
| `@fontsource-variable/noto-sans-arabic` | `5.3.1` | OFL-1.1 | Font of article text and the admin; self-hosted font files bundled into CSS; no runtime third-party font request |
| `@fontsource-variable/noto-kufi-arabic` | `5.3.1` | OFL-1.1 | Headings font for the optional `kufiHeadings` pairing; self-hosted; verify Alpine build size/loading; drop the option if it misses the performance budget |
| `npm` | workspace `10.9.2`; Docker Node 24.22.3 image ships `11.19.1` | Artistic-2.0 | Package manager is `npm`; lockfile is `package-lock.json` |
| `vitest` | `5.1.2` | MIT | Unit/integration tests |
| `@playwright/test` | `1.66.1` | Apache-2.0 | Browser/e2e tests |
| `pg` | `8.23.1` | MIT | Only if required as a direct dependency by the template/adapter; the adapter brings its own Postgres client. Do not add without checking |
| `next-sitemap` | `4.2.3` | MIT | **Not used.** Replaced by built-in `app/robots.ts` and XML route handlers for both sitemaps (`app/sitemap.xml/route.ts`, `app/news-sitemap.xml/route.ts`) |

### Docker images

| Image | Observed tag | Notes |
| --- | --- | --- |
| `node` | `24.22.3-bookworm-slim` (implementation); `24.22.3-alpine` was the original plan | Build and runtime. Satisfies Payload engine `^24.22.3`; Debian slim was chosen for simpler sharp/native compatibility |
| `postgres` | `18.7-alpine` | Verify Payload Postgres adapter support for PG 18 at build; fall back to latest 17.x if any incompatibility appears |
| `caddy` | `2.11.9-alpine` | Stock image, no custom plugins |
| `restic` | `0.20.0` | Installed on host from official release package; verify checksum/signature |
| `k6` | `2.4.0` | Load test only. Installed on a test machine or run via official image; not a production service |

> `restic` and `k6` npm packages with those names are unrelated/placeholder packages. Use official releases.

### Version pinning rules

- All `@payloadcms/*` packages and `payload` must be the **exact same version** (`3.97.0` now). Update them together.
- Pin exact versions in `package.json` (or keep lockfile-enforced ranges) and commit `package-lock.json`. The Docker build uses `npm ci`.
- Use the same `sharp` version across Payload and Next. Do not install two copies if avoidable.
- `NEXT_PUBLIC_*` values are inlined at build time. A domain change requires an image rebuild.
- Enable Dependabot/Renovate or a monthly manual update routine after launch. Group Payload packages.

## 2. Runtime dependency budget (v1)

Start from the official Payload Website template's `package.json`, remove Mongoose/MongoDB and unused template features, add the Postgres adapter and official plugins. Final dependency list must be reviewed before adding anything else.

### Required application packages

| Area | Packages |
| --- | --- |
| Core | `next`, `react`, `react-dom`, `payload`, `@payloadcms/next`, `@payloadcms/db-postgres`, `@payloadcms/richtext-lexical`, `@payloadcms/translations`, `@payloadcms/ui` (custom admin field hooks/components), `graphql` (peer of `@payloadcms/next`; GraphQL API disabled) |
| Payload plugins | `@payloadcms/plugin-seo`, `@payloadcms/plugin-search`, `@payloadcms/plugin-redirects`, `@payloadcms/plugin-nested-docs`, `@payloadcms/plugin-form-builder` |
| Images/fonts | `sharp`, `@fontsource-variable/noto-sans-arabic`, `@fontsource-variable/noto-kufi-arabic` (conditional: ships only if the `kufiHeadings` pairing stays in v1 after the Phase 0 size/loading check; if cut, remove the option and package together) |
| UI | `tailwindcss` + template's existing Tailwind/PostCSS setup; shadcn/ui copied components and their Radix/`class-variance-authority`/`clsx`/`tailwind-merge`/`lucide-react` dependencies; no whole component library |
| Forms | Template's existing React Hook Form + validation resolver if retained for Form Builder renderer; do not add a second form library |

### Dev/test packages

- `typescript`, `@types/node`, `@types/react`, `@types/react-dom`
- ESLint + Next ESLint config as in template
- `vitest`, `@playwright/test`
- `shadcn` via `pnpm dlx` (CLI) or dev dependency, not runtime

### Explicitly not installed in v1

| Package / service | Reason |
| --- | --- |
| `@payloadcms/storage-s3` (or any S3 SDK) | Media is local persistent storage per ADR-0001. Only the host backup tool talks to object storage. |
| `mongoose` / MongoDB packages | Template default; removed when switching to Postgres |
| `@payloadcms/plugin-sentry` / Sentry SDK | Optional; adds scope and account setup. Use uptime monitor + container logs for v1. Revisit post-launch. |
| `@payloadcms/plugin-import-export` | "Later" per brief. Import via a one-off script or add post-launch. |
| `@payloadcms/plugin-mcp`, `plugin-stripe`, ecommerce, multi-tenant | Out of scope / security surface |
| `next-sitemap` | Built-in `app/robots.ts` and XML route handlers cover the need |
| `next-auth` / `@auth/*` | Payload auth is enough |
| `redis`, `ioredis`, BullMQ | No Redis at launch; Payload jobs use PostgreSQL |
| Cloudflare SDK / `cloudflare` npm package | Purge API is one `fetch` call; no SDK needed |
| `file-type`, `magic-bytes` | `sharp` metadata validates raster image types. Only add a magic-byte library if sharp validation proves insufficient. |
| `date-fns`, `dayjs`, `moment` | Native `Intl.DateTimeFormat` and Payload date fields are enough |
| Extra carousel/slider library | Use a tiny accessible client component with the existing framework and CSS 3D transforms; the homepage carousel does not need an external library |
| Analytics SDK | Not required for launch; if added later, prefer privacy-friendly server-side or Cloudflare Web Analytics and update privacy docs |

## 3. Library rationale and alternatives

| Need | Choice | Why | Rejected / deferred |
| --- | --- | --- | --- |
| App framework + SEO | Next.js 16 App Router | Required by brief; Metadata API, sitemap/robots conventions, standalone Docker output, image optimizer | Separate SPA + API server (brief forbids) |
| CMS/admin | Payload 3 | Required; official templates/plugins, drafts, versions, access control, Lexical | Strapi, WordPress |
| Database | PostgreSQL 18 + `@payloadcms/db-postgres` | Required; relational integrity, indexes, migrations, reliable dumps | SQLite (not chosen), MongoDB (template default removed) |
| Styling | Tailwind + shadcn/ui RTL | Required; logical utilities, accessible primitives | Sass-only, MUI, Bootstrap RTL |
| Rich text | Lexical via Payload | Built-in, structured JSON, no extra editor integration | TinyMCE, CKEditor, Quill |
| Arabic font | Noto Sans Arabic variable via Fontsource; optional Noto Kufi Arabic for headings | Self-hosted, OFL licenses, good Arabic coverage, no third-party runtime request; Kufi gives a curated heading option without a font uploader | Google Fonts CDN (runtime request), arbitrary font uploads (not allowed in v1), Cairo/Tajawal (owner can choose later through curated presets) |
| Arabic search | Payload Search plugin + custom normalization | Reuses plugin sync/hooks; no external search engine | Meilisearch/Typesense/Elastic (extra service), PostgreSQL Arabic FTS (not built-in) |
| Redirects | Payload Redirects plugin + catch-all resolver | Admin-managed redirects, real HTTP redirects | Hard-coded Next `redirects()` only (requires redeploy) |
| Nested categories | Payload Nested Docs plugin | Parent/child + breadcrumbs | Single flat category list |
| Forms | Payload Form Builder | Ready admin UI, stored submissions, later email | Custom form tables + builder from scratch |
| Structured data | Small typed JSON-LD graph builder in `src/lib/seo/` | No library needed; full control, one `@graph`, and escaping | Schema-dts / next-seo (extra dependency) |
| Caching | Cloudflare Cache Rules + purge, origin `Cache-Control` | Required CDN; keeps app stateless; no Redis/ISR coordination | Next ISR (ADR-0002 rejected for v1), Vercel, Redis cache |
| Load test | k6 | Standard, scriptable, low overhead | ApacheBench (weaker scenarios), JMeter (heavier) |
| Unit/e2e tests | Vitest + Playwright | Fast unit tests, real browser RTL/accessibility checks | Jest (slower config), Cypress (heavier) |
| Backups | `pg_dump -Fc` + restic | Encrypted, deduplicated, off-site, single tool for DB dumps and media files | rclone copy (no dedupe/snapshots), provider snapshots only (not enough) |

## 4. Dependency-add policy

Before adding any package, answer in the task note:

1. What exact problem does it solve that built-in Next/Payload/web APIs cannot solve in under ~30 minutes?
2. Is it actively maintained (recent release, responsive issues, supported Node/Next/Payload)?
3. License compatible with commercial news use? (MIT/ISC/Apache-2.0/BSD/OFL fine; check others.)
4. Does it duplicate an existing package or add a second version of a shared package (React, sharp, zod, date utils)?
5. Does it add client JavaScript, a server process, or a security surface? Could it be a dev-only tool instead?
6. Does it need an ADR (new service, new datastore, new third-party processor, new auth provider)? If yes, write the ADR first.

If the package is only needed for a one-off migration, keep it out of runtime dependencies.

## 5. Candidate project scripts (final names may follow the template)

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "payload": "payload",
    "migrate:create": "payload migrate:create",
    "migrate": "payload migrate",
    "migrate:status": "payload migrate:status",
    "jobs:run": "payload jobs:run",
    "seed": "tsx src/seed.ts"
  }
}
```

Verify script names against current Payload CLI docs (`payload migrate:create`, `payload migrate`, `payload jobs:run`). `tsx` is a dev dependency for seed/scripts only; do not add it to the runtime image if the seed script is dev-only. If the template uses a different runner, follow the template and record it.

## 6. Compatibility risks to check early

| Risk | Check | Fallback |
| --- | --- | --- |
| Next 16.5.x + Payload 3.97 incompatibility despite peer range | Install and boot `/admin`; run build | Use latest 16.4.x patch or whatever Payload peer range/docs currently recommend; record exact version |
| React 19.2.9 vs 19.3.1 | Match template and test admin/Lexical | Use the version the template ships |
| PostgreSQL 18 with Payload adapter | Run migrations + queries + restore | Use latest PostgreSQL 17.x image |
| Tailwind 4.3 with template styles/shadcn | Build UI, inspect CSS | Stay on template's compatible Tailwind 4.1.x and upgrade later |
| shadcn CLI RTL migration on template components | Run migration on a branch, manually review | Keep template styles and apply logical properties manually; use shadcn only for new components |
| `sharp` 0.35.6 native binary in Alpine standalone image | Test image upload + `/_next/image` in the built container | Use the sharp version the template/Payload pins, copy required native packages per Payload/Next docs |
| Noto Sans Arabic variable file format/size | Check bundle size and rendering in browser | Subset woff2 or choose Cairo/Tajawal with owner |
| Noto Kufi Arabic variable file format/size | Check Alpine build size, loading, CLS, and Lighthouse with `kufiHeadings` active | Keep `sans` pairing only, remove the `kufiHeadings` option/package, and update docs 06/22/tests (cut list item 4) |

Record every resolution in [`18-research-log.md`](18-research-log.md).
