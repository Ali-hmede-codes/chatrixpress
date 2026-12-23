# 16 - Feature addition and upgrade playbook

**Status:** Decided process. Use for every change after v1 and for any version upgrade.
**Related:** [`01-ai-working-agreement.md`](01-ai-working-agreement.md), [`03-tech-stack.md`](03-tech-stack.md), [`14-testing-and-launch.md`](14-testing-and-launch.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [`templates/task.md`](templates/task.md), [`templates/doc-update.md`](templates/doc-update.md).

## 1. Core rule

**Before adding or changing anything: re-check the current official documentation and release notes for every version, API, config key, or platform limit involved.** Planning docs record what was true on 18 Dec 2026; vendor behavior moves. If official docs disagree with this pack, official docs win for technical facts, and the docs must be updated to match tested reality. If a **Decided** item would change, write/update an ADR first.

Never paste secrets, tokens, cookies, or private keys into tasks, docs, chat, or commits.

## 2. Classify the request

| Type | Examples | Path |
| --- | --- | --- |
| Content/config change | New category, page, navigation link, contact form field, redirect, timezone | Admin UI + runbook; update docs only if it reveals a missing capability or bug. No code. |
| Bug fix | Wrong access result, broken layout, stale cache, search miss | Reproduce with a test first (systematic debugging), fix root cause, add regression test, update docs if behavior was misunderstood. |
| Frontend-only enhancement | New card style, extra share target, layout tweak | No schema/API change; still check SEO, cache keys, a11y, RTL, performance. For look/feel, prefer adding a curated preset/variant token in `src/design/presets.ts` rather than ad-hoc component styling; no arbitrary CSS/HTML editor. |
| Backend/data feature | New field, collection, status, computed data | Backend first: data model → access → hooks → migration → tests → then frontend. ADR if it changes a decided behavior. Implement as a feature module under `src/features/<key>/` with manifest and `REMOVAL.md`; decide whether an optional feature flag is warranted ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)). |
| Optional feature module / flag change | Toggling default, adding/removing an optional module, adding a slot provider | Follow doc 19 contract: manifest, registry, slot, access unchanged (flags never authorization), flag off tests, purgeEverything on flag save, hard-removal migration/backup checklist. |
| New external integration | Email (SMTP), analytics, Sentry, object storage, search service, CAPTCHA, Cloudflare Access | ADR required. Secrets/env/security/backup/privacy review. New services may violate v1 constraints. Any analytics/tracking feature must be reconciled with the no-engagement/no-third-party-script stance in [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md) section 5. |
| Dependency upgrade/add | Payload/Next/React/Tailwind/sharp/pkg | Dependency-add policy in `03-tech-stack.md`; version-specific re-check + regression suite; lockstep rules below. |
| Architecture change | Second app replica, shared cache, Redis, object storage, multi-language | ADR required, owner approval, rollout/rollback plan, docs update across architecture/deployment/cost. |
| New reader feature | Accounts, comments, newsletter, personalization, view/like counters | Product/privacy/security/legal review; ADR; likely new services. Not a "small feature". |

If a request conflicts with v1 scope (e.g. comments, reader accounts, Stripe, multi-tenant, view counters, arbitrary theme editor), say so, add it to the backlog, and do not build it silently.

## 3. Standard workflow

1. **Write the task** using [`templates/task.md`](templates/task.md): goal, in/out of scope, owner, type, affected docs.
2. **Re-check official sources** (table below). Record URLs, dates, and findings in the task note/research log. Check current registry versions if any package or base image is involved.
3. **Check the constraints:** Does it change data model, roles, URLs, cache keys, sitemaps, JSON-LD, media storage, backups, secrets, privacy, or service count? Decide ADR need.
4. **ADR first** if a **Decided** item changes or a new service/processor/datastore/auth provider is added. ADR states context, decision, alternatives, verification, rollback/exit.
5. **Update docs before code:** data model, permissions, SEO, caching, env, deployment docs as applicable; for optional features update [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md) flag/slot tables, [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), or [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md) if affected. Docs are the contract.
6. **Implement backend first:**
   - fields/collections/globals + access rules + hooks (in the owning feature module when optional);
   - feature manifest, registry/slot wiring, and `REMOVAL.md` for optional modules; flag default/validation if flagged (remember: flags never change access or drop schema);
   - migration (`payload migrate:create`) committed, additive expand/backfill/contract when changing existing data;
   - seed/test fixtures updated;
   - backend integration/permission tests, including negative HTTP tests for any access change, flag-off behavior, and purge/sitemap/schema provider tests.
7. **Implement frontend** only after backend tests pass: server components, `overrideAccess: false`, RTL logical styles, `next/image`, metadata/JSON-LD graph updates via `lib/seo`, empty/error states; optional UI enters through registry slots and checks its flag (disabled routes return 404, never CSS-only hiding).
8. **Cross-cutting review** using the impact checklist (section 4).
9. **Test on the release build** with real PostgreSQL: typecheck, lint, unit, integration, permission suite, registry/flag tests, Playwright, cache/SEO/structure-data checks as applicable.
10. **Deploy** using the runbook: pre-deploy dump + recent backup → build → migration → switch app → purge all if HTML/assets/tokens/behavior changed → smoke test → monitor. Purge affected content URLs if only data changed.
11. **Update records:** docs, research log, checklists, `doc-update.md`; add monitoring/alerts if the feature can fail quietly.
12. **Post-launch check:** verify the feature works through Cloudflare, check logs/errors for a day, then close the task.

**Hard removal** of a feature follows [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md) section 6: prefer the soft flag first; then dependency check, registry/route/slot removal, reviewed migration dropping only that feature's data, verify backup first, re-run restore drill, purge everything, update tests/docs. Never delete code and leave orphan schema silently, and never drop data without a verified backup and owner awareness.

## 4. Impact checklist (answer every time)

### Data and migration

- [ ] New/changed fields nullable first, backfill, then enforce? (Expand → migrate → contract.)
- [ ] Migration generated, reviewed, committed, tested on a copy of production-like data.
- [ ] Indexes justified by a real query; `EXPLAIN` checked if listing/query changes (including tag relation, trending, search norm).
- [ ] Rollback: old app image still compatible with schema, or restore plan documented.
- [ ] Versions/drafts/search records/payload jobs tables impacted? Tag title/alias changes resync search or document reindex fallback?
- [ ] Optional feature: schema is registered even when flag off (no schema toggle); hard removal includes migration + backup + restore-drill update.

### Feature modules, design, and flags

- [ ] Optional feature lives in `src/features/<key>/` with `manifest.ts`, tests, and `REMOVAL.md`; registered explicitly in `src/features/registry.ts`.
- [ ] Shared code does not import optional feature UI directly; new slots/providers return `null`/skip when flag off.
- [ ] New flag added to `feature-flags` global + defaults + dependency validation + docs 19 table + flag-off tests; flag save calls `purgeEverything()`.
- [ ] Flags never gate access control or hide private data; access tests pass with flags off.
- [ ] Design changes use tokens/variants in `src/design/presets.ts` with contrast tests and RTL/perf review; no arbitrary CSS/HTML/font uploads in admin.
- [ ] No view/like counters, engagement tracking, or third-party analytics introduced without explicit ADR/owner decision.

### Access and roles

- [ ] Access rules for create/read/update/delete + field-level and `readVersions`; hidden UI is not security.
- [ ] Public reads use `overrideAccess: false`; no new `overrideAccess: true` in public code.
- [ ] Author cannot publish/unpublish/schedule/delete/manage/change author/change admin-only article flags (`featured`, `breaking`, `trending`, `trendingUntil`)/write the hidden `relatedArticles` field/edit or delete tags/manage design or flags/escalate role after the change.
- [ ] If the change adds an upload or public media route, verify file signature/size validation, access rules, range/caching behavior, proxy body limits, and backup inclusion.
- [ ] Negative HTTP tests added for each role (anonymous, author A, author B, admin) as applicable; test field-access bypass attempts via direct REST PATCH.
- [ ] First-user bootstrap / no public registration unaffected.

### URLs, SEO, redirects

- [ ] Canonical/URL builder updated in `lib/urls.ts` with `encodeURIComponent` per segment; no hand-built URLs.
- [ ] Article ID+slug behavior preserved (`/article/{id}/{slug}`, 308 old/missing slug); new routes have metadata, canonical, OG/Twitter, robots policy; slugs preserve Arabic (never transliterate) and use `slugifyArabic()`.
- [ ] Effective SEO fallback chain updated in `lib/seo/` (shared by metadata, schema, preview, sitemap); no duplicated stored auto text.
- [ ] Schema graph updated with the right node types (`NewsMediaOrganization`, `WebSite`, `WebPage`/`AboutPage`/`ContactPage`, `CollectionPage`/`ItemList`, `BreadcrumbList`, `NewsArticle` subtypes) rendered as one escaped `@graph`; validated with Rich Results/Schema Validator; no fake data or `interactionStatistic`.
- [ ] Sitemap/news sitemap include new public content only when indexable; `news:keywords` still from tag titles (no `#`); robots/`noindex` policy respected for thin tag hubs, empty trending, search.
- [ ] Redirects/404/canonical redirects tested behind Cloudflare; tag/page/category slug-change runbook updated; Arabic slug/encoding/bidi handled; `Location` header preserves encoding.

### Caching, purge, performance

- [ ] Does this route/content get Cloudflare cached? Are headers, cookies, Vary, cache key correct?
- [ ] New public URL patterns added to Cache Rules / bypass rules (staff, preview, admin, API, search); disabled flag routes return 404 not stale 200.
- [ ] What purge targets are needed on change? New page/type/include path (e.g. tag hub, `/trending`) in `purgeContributors`; purge on publish/unpublish/delete/global save; no purge on draft-only saves.
- [ ] New global/cross-cutting setting (design/tokens/flags/tag metadata) calls `purgeEverything()`; homepage/pinned changes purge `/` + `/trending`.
- [ ] 300-second TTL fallback still acceptable (including time-based trending expiry); purge failures logged not thrown.
- [ ] Origin query cost checked: limits, `select`, `depth`, indexes, parallel queries, no N+1, request-memoized flags/design/globals, no unbounded lists.
- [ ] `pnpm build` still needs no database; app remains stateless for page cache.
- [ ] Images: correct size/width/height/sizes/lazy/priority; no third-party scripts; bundle/font size impact checked (including Kufi pairing).
- [ ] `Vary`/`Accept` implications checked before enabling new image formats; AVIF remains deferred until verified.

### Media, forms, files

- [ ] Upload types/size validation still enforced; no SVG/HTML; sharp checks updated if new formats.
- [ ] Media replacement rule respected; purge file/size URLs; backups still cover new file locations.
- [ ] Forms: field limits/validation/rate limit; no upload/payment fields unless approved; submissions admin-only.
- [ ] Body size caps and Caddy config still adequate.

### Security and privacy

- [ ] New inputs validated server-side; output escaped; no raw HTML from users.
- [ ] New secrets in env only, server-side, documented in `12-configuration-and-env.md` with placeholders; never `NEXT_PUBLIC_*`.
- [ ] Rate limits/CSRF/CORS/cookies reviewed for new endpoints.
- [ ] New third-party script/processor means privacy policy + owner approval + CSP review.
- [ ] Preview/auth flows still safe; no secret in logs/query URLs.
- [ ] `pnpm audit` / dependency risk reviewed for new packages.

### Operations and backups

- [ ] New env vars/volumes/ports/config added to Compose/docs/env example.
- [ ] Still exactly three Compose services; no new daemon.
- [ ] Backups cover any new persistent data (DB tables already covered by dump; new host paths must be added to restic).
- [ ] Monitoring/health checks/alerting updated for failure modes.
- [ ] Deploy/rollback steps updated; migration order matters.

### Frontend/RTL/accessibility

- [ ] `<html lang="ar" dir="rtl">`; logical utilities; directional icons flipped; portals/dialogs `dir="rtl"`.
- [ ] Keyboard/focus/labels/ARIA/live regions; contrast; touch targets; 320 px overflow.
- [ ] Mixed Arabic/English/numbers bidi, Western digits, Gregorian dates/timezone.
- [ ] Loading/empty/error states in Arabic; no stack traces.
- [ ] Playwright coverage added.

## 5. Official sources to re-check by area

| Area | Primary sources (verify URLs at time of work) |
| --- | --- |
| Payload core/config | payloadcms.com/docs (configuration, collections, globals, fields, access control, hooks, auth, queries, uploads, versions/drafts, jobs queue, database/postgres, migrations, deployment, admin, custom components/actions, i18n) |
| Payload plugins | Search, Redirects, Nested Docs, Form Builder, SEO plugin docs |
| Next.js | nextjs.org/docs: App Router, metadata/generateMetadata, robots, sitemap, route handlers, redirect/permanentRedirect/notFound, proxy.ts, next/image, next.config (output standalone, images), self-hosting/Cache-Control |
| Cloudflare | Cache Rules, default cache behavior, purge cache API/limits, rate limiting rules, Cloudflare Access, SSL/TLS Full (strict), Origin CA, IP ranges, Web Analytics, percent-encoded URL handling |
| Arabic/RTL UI | ui.shadcn.com/docs/rtl, Tailwind logical properties, Fontsource Noto Sans Arabic + Noto Kufi Arabic, MDN Intl/Unicode, CSP `style-src`/`style-src-attr` docs |
| SEO | Google Search Central: News sitemap, Article structured data (incl. subtypes), Breadcrumb, CollectionPage/ItemList/carousel, Organization/NewsMediaOrganization/WebSite, robots.txt, sitemap overview, crawler docs; Schema.org; Search Console |
| Performance | web.dev Core Web Vitals, Lighthouse, k6 docs |
| Backups/ops | restic docs (backup, forget, check, restore, S3), Docker/Compose docs, Caddy docs, PostgreSQL docs (pg_dump/pg_restore, PGDATA), systemd timer docs |
| Versions | Official npm registry (`npm view <pkg> version`), Docker Hub/GitHub releases, Node release notes |

## 6. Version upgrade playbook

### Rules

- Update **all `payload` and `@payloadcms/*` packages together**, exact same version. Read Payload's release notes/changelog for breaking changes and migration notes.
- Respect peer ranges: Next.js, React, TypeScript, Tailwind, sharp. Do not jump majors casually (for example TypeScript 5.x → 7, React 19.2 → 19.3, Next 16.5 → 17) without a separate test task.
- Pin exact versions or commit the lockfile; Docker builds use `--frozen-lockfile`.
- Upgrade one layer at a time (e.g. Payload patch set; then Next patch; then dev tools) so regressions are attributable.
- Base images: review CVE updates monthly; pin version tags, optionally digests; rebuild and redeploy via the standard runbook.

### Upgrade task steps

1. Re-check release notes, current peer dependency ranges (registry) and docs for changed config keys.
2. Read Payload's upgrade/migration guide; identify schema/config changes.
3. Update lockfile on a branch; run `pnpm install`, `pnpm typecheck`, `pnpm lint`, unit/integration, permission suite, and `pnpm build` (no DB).
4. Generate/verify migrations if Payload schema output changed; test on a copy of production-like data.
5. Build the Alpine runner/migrator images and run Playwright + a smoke test in the container (admin, uploads, `/_next/image`, preview, search, scheduling job).
6. Re-run cache matrix/publish freshness if Next/Cloudflare behavior could change; re-check CSP/report-only violations.
7. Deploy with pre-deploy dump + backup + rollback tag; monitor.
8. Record exact versions and findings in `03-tech-stack.md` and `18-research-log.md`.

Rollback: redeploy previous image tag; if the migration is additive/backward compatible, rollback is usually instant; otherwise restore pre-deploy dump per runbook. Never run un-tested migrations in production.

## 7. Recipes for likely post-launch changes

Each recipe still follows the full workflow above; these are starting points, not permission to skip checks.

### 7.1 Enable AVIF image delivery

- Re-check Next `images.formats` and Cloudflare cache behavior for `Accept`/Vary. Test with curl using different `Accept` headers through Cloudflare: confirm a cached AVIF response is never served to a non-AVIF client under the same URL.
- If shared-cache content negotiation is unsafe, use a separate URL strategy or skip AVIF; WebP remains acceptable. Update caching/media docs and rerun image/cache tests.

### 7.2 Speed up search with `pg_trgm`

- Measure slow queries and table size first (`EXPLAIN ANALYZE`). Verify PostgreSQL extension availability/creation privileges and Payload migration support for `CREATE EXTENSION`/GIN indexes.
- Add GIN trigram indexes on normalized search columns via reviewed migration; confirm `LIKE '%token%'` uses them; test reindex, search variants, and restore. Keep the existing search collection.

### 7.3 Contact form email notifications

- Re-check current Payload email adapter docs, install the official adapter package (dependency-add policy), add SMTP env vars (server-only) + docs, verify sender/domain SPF/DKIM with provider.
- Notifications are best-effort after storage; failure to send email must not lose the stored submission. Escape user content in email; never log message bodies. Test with real SMTP and failure path.

### 7.4 RSS feed

- Add `/rss.xml` or `/feed.xml` route handler; published articles newest first, sensible limit (e.g. 50), valid XML with XML declaration, channel title/link/description/language `ar`, item title/link/guid/pubDate/description/category; absolute URLs, XML escaping, cache headers + purge on publish/unpublish/delete; add to robots? (RSS is meant for readers, allow it) and optionally link icon.
- XSS/escaping test; no full article HTML unless sanitized (prefer excerpt). Document in SEO/frontend docs.

### 7.5 Author pages (implemented 19 Dec 2026, ADR-0009)

- `/authors` directory and `/author/{id}/{name-slug}` profile/works pages now ship, with `/page/{N}` pagination and 308 canonical redirects. URLs use the Arabic-first derived name slug plus the stable numeric id.
- Public profile fields (`jobTitle`, `bio`, `avatar`) are writable by an admin or by the user on their own record (ADR-0028); authors can upload a new avatar from the relationship picker. `/api/users` remains private to guests; server-only helpers project only safe profile fields. `articles.author` exposes the relationship id for bylines.
- `ProfilePage`/`Person` JSON-LD, `Person.url` on articles, `/authors` + author URLs in `/sitemap.xml`, and profile-change purge targets are implemented.
- `authorName` remains the byline snapshot; the author page and article author box use the current public profile. Renames change the slug and old URLs 308 by id. Migrations were added; no backfill is needed for nullable fields.
- Keep the no-email/no-private-account rule; add tests whenever profile fields or author URLs change.

### 7.5a Article video (implemented 19 Dec 2026, ADR-0009)

- Article video supports an uploaded `videos` document (`videoFile`, MP4/WebM/Ogg, 200 MiB, ADR-0010) or a URL: YouTube (watch/youtu.be/Shorts/Live), Vimeo, and direct HTTPS MP4/WebM/Ogg. Hero `videoUrl`/`videoTitle` are validated in the article `beforeChange` hook; an uploaded video or the same validated URL can also be placed inside article text through the `videoEmbed` Lexical block.
- Rendering uses a click-to-play facade for both hero and inline videos; embeds use YouTube-nocookie/Vimeo DNT and load only after activation. Do not add raw iframes/HTML blocks.
- Direct video uploads without transcoding are in scope (ADR-0010). Automatic transcoding/thumbnails remain out of scope; a future transcoding feature needs an ADR and media/size/backup plan.

### 7.6 Tag hub enhancements (tags/tag hubs already exist in v1)

- Tag management, article `#` chips, quality-gated `/tag/{slug}` hubs, aliases, search `tagsNorm`, sitemap/schema providers, and purge rules already ship in v1 ([`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), ADR-0007). Do not rebuild them as a post-launch feature.
- Likely enhancements: per-tag hero image/SEO override fields (with migrations + schema), related tags, tag merge/rename assistant that creates redirects, curated featured tags on the homepage (new flag/slot if optional).
- Each enhancement follows this playbook: backend fields/access/hooks/migration, update `tagsNorm`/resync if search changes, tag-page purge/sitemap/schema updates, tests TAG/SEO/SRCH, docs 20 + 21 + 19.

### 7.6a Adding or removing an optional feature flag

- Add: create `src/features/<key>/` with manifest + `REMOVAL.md`; add flag key/default/checkbox to `feature-flags` global; add dependency rules if it depends on an existing flag; register module/slots in `src/features/registry.ts`; add flag-off tests (route 404, slot/sitemap/schema omitted, data preserved, flag save calls `purgeEverything()`); update doc 19 tables and permissions/SEO/cache docs as affected.
- Remove (soft): turn flag off in admin; flag save purges everything; confirm routes 404 and data remains. Remove (hard): follow doc 19 section 6 checklist (dependency check, code/route/slot removal, migration dropping only that feature's tables/columns, backup first, restore-drill re-run, purge everything, docs/tests update).
- Never treat a flag as security; access rules stay enforced with flags off. Never change schema shape based on flag value; schema always includes registered optional fields/collections until a hard-removal migration.

### 7.6b Adding a design preset or variant

- Add tokens/metadata to `src/design/presets.ts` + registry; write automated contrast tests (body text, buttons, accent badge, borders/inputs); add/adjust Tailwind aliases only if needed; verify RTL at 320px/desktop and screenshots for home/article/category/tag/trending; check Lighthouse/LCP/CLS and font payload if typography changes; update docs 22 (and 03/06 if dependencies change). Admin only selects from allowlisted options; never add a free-form CSS/HTML editor.
- Keep component markup reading CSS variables/data attributes so new presets need no component forks; `design-settings` save already calls `purgeEverything()`.

### 7.7 Analytics or Sentry

- Choose privacy-friendly option; update privacy policy, CSP/report-only allowances, cookie/consent behavior (avoid tracking cookies unless legally reviewed), performance impact, env vars and alerting.
- Sentry: official Payload Sentry plugin/SDK version checked; scrub PII/cookies/headers; sample rates; test source maps; not in v1.

### 7.8 Second app replica

- Requires ADR updates: media already on shared host filesystem (single VPS; second host needs shared/object storage); `jobs.autoRun` must run on only one instance (env flag/leader) so scheduled publish is not duplicated; Cloudflare purge still single target; sessions in PostgreSQL work across replicas; Caddy load balancing config; backup covers shared media.
- Test concurrent requests, job deduplication, deploy rolling behavior, and failure of one replica.

### 7.9 Object storage for media

- Supersedes ADR-0001. Choose Payload S3 adapter/private bucket + CDN or public bucket as appropriate, migrate files preserving URLs or add redirects, update `afterRead`/URL helpers/Next image config, Cloudflare rules, CSP `img-src`, backup procedures (DB dump + bucket versioning/lifecycle), keep rollback copy; test uploads, sizes, caching, restore before cutover.

### 7.10 Cloudflare Access for admin

- Re-check current Access plans/limits/app path configuration. Protect `/admin*` and needed `/api/*` staff endpoints while excluding public `/api/media/file/*` and public form submissions. Restrict origin to Cloudflare IPs/Authenticated Origin Pulls. Test staff login, preview, uploads, public pages, Googlebot/media, contact form. Document bypass/emergency admin access. Not a replacement for Payload role checks.

### 7.11 Reader accounts, comments, newsletter, ads

- Treat as a new product phase: ADR, legal/privacy review, auth design (do not mix reader auth into Payload staff users without review), spam/moderation, performance/cache implications (personalized pages break shared caching), database/backup growth, rate limits, consent. Do not bolt onto v1 without explicit owner decision.

## 8. Prohibited shortcuts

- Editing the production database or media files by hand without a documented runbook, backup, and app-level fix.
- Testing permissions or drafts only through the admin UI.
- Running `migrate:create` or dev `push` in production.
- Adding a secret to `NEXT_PUBLIC_*`, docs, chat, build args, or client code.
- Adding a service/container (Redis, search engine, queue) or S3 adapter without an ADR and owner approval.
- Turning on caching/Cache Rules for `/api/*` broadly, or disabling the staff/preview bypass.
- Serving user HTML via `dangerouslySetInnerHTML`, allowing SVG uploads, or skipping link/redirect validation.
- Shipping a backup change without a restore test.
- Upgrading Payload packages individually or jumping major framework versions in the same change as a feature.
- Skipping official-doc re-check because "it worked last time".
- Using a feature flag as an access-control check, or toggling schema shape at runtime (schema is fixed at startup).
- Adding arbitrary CSS/HTML/script/font-upload fields to admin design settings instead of curated presets/tokens.
- Adding view/like/reaction counters, `interactionStatistic`, share counts, or third-party analytics/tracking scripts without an ADR and owner approval (current v1 stance is none).
- Hard-removing a module by deleting code only and leaving orphan schema/data, or dropping tables/columns without a verified backup, migration, and restore-drill update.
- Letting tag renames/alias edits leave stale search docs without resync or a documented reindex fallback.

## 9. Rollout and rollback

- **Schema:** expand-migrate-contract; old image should still run after additive migration until the new image is healthy.
- **Deploy switch:** new image tag; after switching, purge all public HTML if assets/templates/tokens changed. For data-only releases, normal publish hooks handle purges.
- **Rollback triggers:** 5xx spike, broken admin/publish, cache leak, security regression, data errors. Roll back to previous image + purge; restore pre-deploy DB only if migration/data damage (accepting lost writes since dump).
- **Feature flags (v1 framework):** optional public features are gated by the `feature-flags` global and registry modules ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)); flags hide public routes/slots/sitemap/schema entries and preserve data/schema, are admin-only editable, validate dependencies, and their save calls `purgeEverything()`. Use the flag-off path for incidents/soft deferral first; hard removal needs the migration/backup checklist. Environment switches remain only for infrastructure toggles (e.g. `CLOUDFLARE_PURGE_ENABLED`, SMTP enable). Do not rely on obscurity or flags for private data.
- **Post-deploy verification:** smoke tests, cache matrix if applicable, logs/errors, then update docs/research log/checklists and close the task.
