# 15 - Roadmap and backlog (backend first)

**Status:** Decided order and gates. Day ranges are targets, not promises.
**Related:** [`00-project-brief.md`](00-project-brief.md), [`01-ai-working-agreement.md`](01-ai-working-agreement.md), [`14-testing-and-launch.md`](14-testing-and-launch.md), [`16-feature-addition-playbook.md`](16-feature-addition-playbook.md), [`17-checklists.md`](17-checklists.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md).

**Implementation status (19 Dec 2026):** Phase 1 backend core and most Phase 2/4/5 application code exist in `backend/`; the public site, admin, preview, jobs, and search are verified locally. Phase 3 deployment/backup assets and Phase 6 launch gates are still open. See [`23-implementation-review.md`](23-implementation-review.md). The boxes below remain the acceptance gates until each is evidenced.

## 1. Schedule reality

- The original brief asked for a production-ready v1 in about **two weeks**. That was already aggressive for custom Arabic RTL frontend, CMS modeling, hard permissions, SEO, Docker, backups, testing, and launch.
- **The owner has since added material v1 scope** (ADRs 0005-0008, docs 19-22): Arabic-first `/article/{id}/{slug}` URLs and Arabic slug URL rules, managed hashtags/keywords with quality-gated tag hubs, automatic SEO pipeline with a full press schema graph, curated admin-selectable design presets, editorial trending and writing tools, and modular feature slices with safe flags/removal contracts. This is real backend + frontend work, not decoration.
- **Honest estimate for the expanded v1: 15 working days (about 3 weeks)** with one experienced full-stack builder, assuming:
  - the builder works mostly full-time;
  - the owner replies within a day on access/credentials and reviews content quickly;
  - Payload remains the admin engine, with a custom shell/navigation and later per-tab views rather than a separate CMS;
  - default brand/content placeholders are acceptable until real assets arrive;
  - cuts are agreed early if a two-week date is fixed.
- **Comfortable delivery is 3-4+ weeks.** A two-week date is only realistic if the owner signs off on deferrals from section 5.2 (including flag-based deferrals of tag hubs/trending page and the cuttable editorial tools). Do not silently drop owner-requested features to hit a date.
- The cut list in section 5 exists so a deadline can be met without quietly shipping something unsafe or incomplete. Feature flags (ADR-0006) let several optional surfaces be deferred without losing data or code.
- Work is **backend first**: data, roles, permissions, workflows, plugins, SEO helpers, and flags are built and tested before page design. Frontend work starts once backend contracts are stable, then SEO/cache integration follows. Deployment happens early enough to test real Cloudflare caching, purge, and backups before launch.

## 2. Phase map

| Phase | Target working days | Focus | Exit gate (summary) |
| --- | --- | --- | --- |
| 0 | Day 1 | Setup and risk spikes | Versions pinned; Cloudflare cache/purge spike (incl. Arabic-encoded URL) and author draft-only probe pass (or ADRs updated); custom admin/CSS-var/schema-subtype spikes have documented fallbacks; toolchain builds |
| 1 | Days 1-4 | Backend core: config, collections (incl. tags), globals (incl. design-settings, feature-flags), auth, roles, hooks, migrations | Admin boots in Arabic RTL; permission suite mostly green; migrations from fresh DB; upload validation works; flags dependency validation + purge-all stubs |
| 2 | Days 4-7 | Backend features: SEO helpers/graph, search + tag resync, tag indexability, trending helper, redirects, forms, scheduling, purge utility | Backend feature tests green (SRCH, TAG, flag, SEO unit); purge targets verified with spy; reindex works |
| 3 | Days 6-8 | Delivery skeleton: Docker, Compose, Caddy, first VPS deploy, backup timer | Exactly 3 containers healthy; no-DB build; fresh migration on VPS; first restic snapshot exists |
| 4 | Days 8-11 | Frontend: design system (presets/fonts), RTL foundation, home/article/category/tag/trending/pages | All public routes render seeded Arabic content incl. flags on/off; RTL/manual checks; Playwright smoke passes |
| 5 | Days 11-13 | Frontend integration: automatic SEO/schema graph, metadata, sitemaps, search, contact, preview, admin SEO preview/duplicate action (or fallbacks), real cache/purge | SEO/search/contact/cache matrix + freshness tests pass |
| 6 | Days 13-15 | Hardening, load, restore drill, launch readiness | All launch gates in `14-testing-and-launch.md` pass; owner sign-off |
| 7 | Launch day + 1 week | Launch and post-launch watch | Sitemaps submitted; backups running; first-week checks done |

Days overlap where a task can run in parallel (for example, VPS deployment while frontend foundation starts). With one builder, treat the end date as the sum of unfinished work, not a guarantee. If the owner insists on the original 10-day date, apply section 5.2 before Phase 2 and record the signed cuts.

## 3. Phase details and acceptance criteria

### Phase 0 - Setup and risk spikes (Day 1)

Tasks:

- **P0-01 Environment and repo:** confirm workspace, Node 24.22.3/pnpm version, PostgreSQL locally (or local Compose), git repository, `.gitignore`/`.dockerignore` baseline. Do not commit secrets.
- **P0-02 Verify stack and scaffold:** re-check current official docs and registry versions in [`03-tech-stack.md`](03-tech-stack.md); scaffold from the official Payload Website template; switch to PostgreSQL; boot `/admin` and `/api/health`; get `pnpm build` passing. Record exact resolved versions.
- **P0-03 Cloudflare spike (ADR-0002):** with a test hostname/zone, prove anonymous HTML `cf-cache-status: HIT`, staff-cookie/preview bypass, origin header behaviour, and a server-side purge-by-URL call (including an Arabic percent-encoded path). Record free-plan rule limits. Do this **before** frontend/caching work.
- **P0-04 Author draft-only probe (ADR-0003):** build a minimal collection or use the real articles collection early and prove in installed Payload source + one integration test that a `beforeOperation` guard forces draft writes and rejects publish intent. If not, record the fallback.
- **P0-05 RTL/tooling/schema spikes:** determine whether the template uses shadcn/ui; test `shadcn migrate rtl` or manual plan; verify sharp native binaries work in a minimal Alpine standalone container; confirm PostgreSQL 18 image data directory/volume path; decide migration vs push workflow.
- **P0-06 Expanded-scope spikes (each has a documented fallback in docs 20-22):** (a) test CSS-variable injection on `<html>` against the planned CSP (`style-src`), no FOUC; (b) test `@fontsource-variable/noto-kufi-arabic` build size/loading in the Alpine container; (c) confirm Payload 3.97 custom admin components/actions or plan the documented fallbacks for SEO preview/checklist and duplicate-as-draft; (d) verify Payload relationship inline-create behavior for authors + async `beforeSync`/tag population for search; (e) check Rich Results Test acceptance of `AnalysisNewsArticle`/`OpinionNewsArticle` and `NewsMediaOrganization`; (f) verify 308 redirect `Location` with percent-encoded Arabic slug through Caddy+Cloudflare and Cloudflare purge-by-URL on that encoded path (extends P0-03).
- **P0-07 Owner inputs request (plain list, no secrets in chat):** domain/DNS access, VPS/SSH access, Cloudflare zone access, backup bucket choice/credentials path, brand/preset/font/timezone defaults, initial hashtag vocabulary and policy URLs (optional). Continue with defaults where inputs are late.

Exit gate:

- [ ] Versions pinned; initial build passes; admin loads.
- [ ] Cloudflare spike evidence recorded (incl. Arabic-encoded path redirect/purge); ADR-0002 confirmed or revised before further cache work.
- [ ] Author guard probe result recorded; ADR-0003 confirmed or fallback chosen.
- [ ] Expanded-scope spike results/fallbacks recorded in research log (CSP/CSS vars, Kufi font size, custom admin components, schema subtypes, inline tag create, async search sync).
- [ ] Migration workflow chosen and written in research log.

### Phase 1 - Backend core: data, roles, permissions, flags (Days 1-4)

Tasks:

- **P1-01 Payload base config:** env loading, `serverURL`, Postgres adapter (no push in production), Arabic i18n, admin user, CORS/CSRF, GraphQL disabled, telemetry off if available, jobs config placeholder; feature registry skeleton (`src/features/registry.ts`, `types.ts`) per doc 19.
- **P1-02 Users and auth:** `users` collection, role field, admin/author access, first-user admin bootstrap, password/session/lockout settings, cookie flags, no public registration, last-admin and user-with-articles delete guards.
- **P1-03 Media collection:** local `staticDir`, sizes, fields, access, sharp validation, `afterRead` relative URL normalization, `modifyResponseHeaders`, reference-delete guard, replacement/purge hooks (purge utility can be a stub in this phase, finalized Phase 2).
- **P1-04 Categories:** Nested Docs config, fields, unique/reserved slug validation (`page` reserved, Arabic-first slugify), public read/admin write, tree/path helpers and tests, purge hook stub.
- **P1-05 Tags (`src/features/tags/`):** `tags` collection (`title`, unique Arabic `slug`, unique hidden `key = normalizeArabic(title)`, `description`, search-only `aliases`), cleanup/key/reserved validation, reference delete guard, staff create / admin update+delete access, purge-all hook stub, tag URL/slug/indexability helpers, article `tags` relationship field (max 10, dedupe/ID validation); tests TAG-01..TAG-13 first pass.
- **P1-06 Articles:** all fields including `tags` relation, `articleType`, admin-only `trending`/`trendingUntil` (plus existing `featured`/`breaking` field access), hidden legacy `relatedArticles` (automatic related list per ADR-0010), optional `videoFile` upload, Lexical feature set, drafts/versions, `schedulePublish`, access rules, author draft-only guard, `beforeChange` author/authorName/publishedAt, `slugifyArabic()` slug generation, indexes (incl. trending + relationship), preview URL config (route itself in Phase 5).
- **P1-07 Pages and globals:** pages collection with layout blocks; header, footer, homepage (incl. `showTrending`, `trendingStories`), site-settings (incl. optional policy URLs); `design-settings` and `feature-flags` globals with allowlisted fields, defaults, dependency validation, `purgeEverything()` save hook, Arabic labels, access.
- **P1-08 Initial migration + dev seed:** generate initial migration from clean DB, apply it, write idempotent dev-only seed (users, categories, pages, dev-only starter tags, form later, sample articles with tags/trending examples) that refuses production/non-local DB. Placeholder assets only.
- **P1-09 Backend permission suite (first pass):** implement PERM-01..PERM-33 HTTP tests for what exists (incl. admin-only trending/flags/design/tag update, author tag create/assign); run against real DB/app. Add lifecycle hook tests.

Exit gate:

- [ ] Fresh database → `pnpm payload migrate` → admin login → first user becomes admin.
- [ ] Permission suite passes for users, media, categories, tags, articles, pages, globals; author guard tests (draft/no-flag, publish attempt, unpublish attempt, schedule, bulk, admin-only fields) pass or fallback recorded.
- [ ] Admin is Arabic RTL; author navigation hides admin-only collections/fields; hidden routes are still denied by API.
- [ ] Design-settings/feature-flags defaults and dependency validation work (invalid flag combination rejected); save hooks call purgeEverything stub.
- [ ] Tag duplicate key/slug blocked; delete-referenced guard works on main rows (version residual documented); Arabic slugs validate and preserve Arabic.
- [ ] Media invalid-type/oversize tests pass; generated sizes and relative URLs verified.
- [ ] Seed works only in dev/test.

### Phase 2 - Backend features and content operations (Days 4-7)

Tasks:

- **P2-01 SEO helpers + SEO plugin:** `src/lib/seo/` effective SEO, metadata builder, schema graph nodes, JSON-LD escaping, `auditArticle`, title/description/image helpers; unit tests. SEO plugin fields on articles/pages, Arabic labels/help, automatic fallbacks (no stored auto duplication).
- **P2-02 Search plugin and Arabic normalization:** `normalizeArabic`, `slugifyArabic`, `tokenizeQuery`, `lexicalToPlainText`, search collection overrides, `beforeSync` reading managed tag titles+aliases (verify relationship population/async), `syncDrafts: false`, `deleteDrafts: true`, priority `featured ? 10 : trending ? 5 : 1`; tag update `resyncArticlesForTag` (or documented reindex fallback); admin reindex verified; integration cases SRCH-01..SRCH-20 (query helper can run via Local API/test endpoint before the search page exists).
- **P2-03 Redirects plugin:** fields/labels/access, `from`/`to` validation, duplicate/self-loop checks, purge hooks, resolver helper for one-hop lookup + tests; tag/page/category old-slug redirect runbook verified.
- **P2-04 Forms:** Form Builder with payment/upload disabled; contact form definition via seed/admin; submissions access (public create via gated server action/route, admin read/manage); validation/length limits; verify SMTP not required.
- **P2-05 Jobs and scheduling:** jobs `autoRun` config verified; scheduled publish/unpublish integration test with real DB; ensure author cannot enqueue; document single-runner rule.
- **P2-06 Cloudflare purge utility:** server-only fetch client, chunking, retries/timeout, logging without secrets, no-op switch, mocks/tests; wire article/category/page/tags/global/redirect hooks (article targets incl. tag hubs when `tagPages` on, `/trending` when enabled; homepage pins; design-settings/feature-flags/tag metadata → `purgeEverything`) and verify targets with a test spy. Verify draft-only saves do not purge; flag off skips module targets; disabled routes purged on flag change.
- **P2-07 Editorial backend services:** tag indexability (`isTagPageIndexable`) + tag page count/query helpers; trending helpers (`isTrendingActive`, `getTrendingArticles` pinned/active/combined/fallback with injected `now`); homepage trending integration; unit tests for window expiry, order, dedupe, fallback, pagination.
- **P2-08 Cache headers/route policy prep:** `proxy.ts` public/no-store logic design or implementation, preview cookie/query names aligned with Cloudflare bypass rules, health route without cache/DB details; request-memoized flag/design readers.
- **P2-09 Backend docs pass:** update data model/permissions/search/caching/research log with tested behaviors (hook payload on draft saves, reindex/resync steps, purge URL chunk limit, jobs queue name, flag dependency errors, tag deletion version coverage).

Exit gate:

- [ ] All backend integration tests pass (permissions, tags, search, trending, forms, redirects, scheduling, purge targets, flags).
- [ ] Reindex after seed yields search count = published article count; drafts absent; tag titles+aliases searchable; tag rename resync passes SRCH-16..18.
- [ ] Indexability gate and trending helper unit tests pass (0/1/2/3 articles, description presence, 48h expiry, pinned order, fallback).
- [ ] Scheduled publish/unpublish works unattended via runner and purges correctly (test spy).
- [ ] No purge on draft-only saves; purge targets for publish/unpublish/slug change/category change/tags/trending/design/flags/homepage verified; purgeEverything on tag metadata, design, flags.
- [ ] Public REST API exposes published-only content with correct access; flags do not alter authorization.

### Phase 3 - Delivery skeleton, first deploy, backup foundation (Days 6-8)

Tasks:

- **P3-01 Dockerfile:** multi-stage `base/deps/builder/runner` + `migrator` target; pinned Node/pnpm; non-root runtime (UID 1001); `NEXT_PUBLIC_SERVER_URL` build arg; no secrets in build; no-DB `pnpm build`; sharp/standalone check in container.
- **P3-02 Compose + Caddy:** exactly `app`, `postgres`, `caddy`; named `postgres_data`; bind mount `/srv/chatrixpress/media:/data/media`; no published DB/app ports; healthchecks; log rotation; Caddyfile with Origin CA TLS, reverse proxy, headers, body cap, `/api/internal/*` block, trusted Cloudflare proxies (verify syntax).
- **P3-03 Cloudflare zone:** DNS proxied, Full (strict), Always Use HTTPS, Cache Rules from the caching doc, rate limiting rules, scoped purge token in app env, optional Origin CA cert installed.
- **P3-04 First production deploy:** host setup/firewall/SSH, directories/permissions, build runner+migrator images, start postgres, run migrations, start app/caddy, first admin, smoke admin/health. Use placeholder content only.
- **P3-05 Backup foundation:** install restic/postgresql-client on host; `/etc/chatrixpress/backup.env` + restic password file + off-VPS copy; init private bucket/repo; backup script; systemd service/timer; first manual backup + snapshot listing; heartbeat placeholder; record.
- **P3-06 Purge live test:** trigger a harmless content change on VPS (e.g. draft publish then unpublish/delete a test article) and verify real Cloudflare purge + fresh content; check logs contain no token. (Can overlap Phase 5 cache matrix.)

Exit gate:

- [ ] `docker compose ps` shows exactly app/postgres/caddy healthy; no extra services.
- [ ] Image builds and runs with no database at build time; migration runs on VPS via migrator image.
- [ ] Public domain serves HTTPS via Cloudflare with Origin CA cert; `/admin` works; firewall only 22/80/443.
- [ ] First restic snapshot exists and contains dump + media; timer enabled; credentials root-only and not in app container.
- [ ] Real purge call from the app succeeds with scoped token (or the ADR-0002 fallback is in effect).

### Phase 4 - Frontend foundation and public pages (Days 8-11)

Tasks:

- **P4-01 RTL design system + presets:** root layout `<html lang="ar" dir="rtl">` with design-settings CSS variables/data attributes, `src/design/presets.ts` tokens (3 presets), `sans`/`kufiHeadings` fonts self-hosted (Noto Sans Arabic + optional Noto Kufi Arabic), density/header/card style variants, Tailwind theme aliases, shadcn setup/RTL migration as needed, DirectionProvider if required, no physical left/right utilities in new code, contrast tests.
- **P4-02 Shared layout/components:** data helpers (`cache()`-deduped globals/settings/flags/design), SiteHeader (standard/centered variants) with mobile Sheet menu and search link gated by flag, SiteFooter, skip link, Media/ArticleCard/ArticleMeta/Breadcrumbs/Pagination/RichText/JsonLd/EmptyState/TagChips/ArticleTypeBadge/ReadingTime/ShareLinks/AuthorAvatar/AuthorCard/AuthorsSection/VideoBadge/VideoPlayer, formatting helpers (`lib/format.ts`, `lib/urls.ts`).
- **P4-03 Home page:** slot-based sections: transparent "على مدار الساعة" news ticker (latest + breaking markers), automatic newest-all-categories top lead (main/secondary/cards; no manual pins), trending "رائج الآن" section (pinned/active/fallback per doc 22), ordered category sections with descendants, "كتّاب المنصة" authors strip, empty state; each optional section checks its flag.
- **P4-04 Article page:** `/article/[id]/[[...slug]]` route wrapper, strict ID parsing/encoding, 308 canonical slug redirect (incl. leading zeros/extra segments), visible full breadcrumb, wide editorial header, hero image or click-to-play uploaded/URL video, linked byline/author card, reading rail with latest works, dates/reading-time, share/copy flag, rich text, linked/non-linked `#` tag chips, automatic related flag, back-to-category, 404 for drafts/missing/malformed.
- **P4-05 Category page:** nested path + pagination parsing, descendants aggregation, visible breadcrumbs, child chips, grid, empty state, 404 invalid page, `/page/1` redirect/404.
- **P4-06 Tag hub pages:** `/tag/[slug]` + pagination wrappers with flag check, redirect check then 404, breadcrumb/H1/description grid, indexability gate → robots meta, empty state, pagination.
- **P4-07 Trending page:** `/trending` + pagination wrapper with flag check, pinned+active dedupe list, empty state + noindex when empty, pagination.
- **P4-08 Static pages and 404:** catch-all page rendering layout blocks, redirect lookup, not-found, error boundary; contact page layout ready for form block with flag-off message.
- **P4-09 RTL, design variants, and responsive manual pass:** header/menu, cards, article body, pagination, breadcrumbs, tag/trending, mixed text, 320 px, keyboard focus; screenshots for 3 presets (not pixel snapshots).
- **P4-10 Frontend smoke tests (Playwright):** home/authors/author-profile/article/category/tag/trending/pages/404/mobile menu/render assertions; author URL redirects; video facade click-to-play; flags on/off route 404s and hidden slots; no third-party requests before video activation; no anonymous cookies.
- **P4-11 Author pages and article video:** `/authors` directory and `/author/{id}/{name-slug}` profile/works pagination, safe public author projection, byline links, ProfilePage/Person schema, sitemap/purge, article `videoUrl`/`videoTitle` validation and YouTube/Vimeo/direct click-to-play player (ADR-0009); direct `videos` upload + uploaded inline block (ADR-0010).

Exit gate:

- [ ] All public routes (including tag hub and trending) render real seeded Arabic content on mobile/desktop; draft/pending content never rendered publicly.
- [ ] Author directory/profile pages render safe public profile fields, works, canonical URLs and JSON-LD; no email/private account data; `/api/users` stays denied to guests.
- [ ] Video URL validation and the click-to-play facade work for supported providers; no external video request occurs before activation.
- [ ] Design presets/variants render from `design-settings` without FOUC or CSP errors; all 3 presets pass contrast and 320px overflow checks.
- [ ] RTL manual checklist complete; hero uses `priority` and accurate `sizes`; other images lazy; fonts self-hosted.
- [ ] `pnpm build` still requires no DB; server components use `overrideAccess: false`; root HTML carries no engagement counters/third-party scripts.
- [ ] Playwright smoke green for routes and flag-off 404 states.

### Phase 5 - Search, contact form, preview, SEO automation, and cache integration (Days 11-13)

Tasks:

- **P5-01 Metadata and canonical system:** `metadataBase`, `buildMetadata()` + effective SEO fallbacks on every route, title/description/canonical/OG/Twitter, image selection/absolute media URLs, search noindex, thin tag noindex, empty trending noindex, 404 metadata, canonical encoded `/article/{id}/{slug}`, `/tag/...`, `/trending`.
- **P5-02 Structured data graph:** one `@graph` per public page from doc 21 — NewsMediaOrganization + WebSite site nodes, WebPage/AboutPage/ContactPage/ProfilePage, NewsArticle subtypes (or verified fallback), author Person with profile URL, CollectionPage + ItemList, BreadcrumbList; escaped JSON-LD; no `interactionStatistic`/fake data; tests + Rich Results/Schema Validator evidence.
- **P5-03 robots and sitemaps:** `app/robots.ts`, `sitemap.xml/route.ts`, `news-sitemap.xml/route.ts` with new article URLs, public author pages/directory, indexable tags only, enabled trending only, XML escaping, 48h/1000 limits, `news:keywords` from tags, cache headers, published-only queries; wire purge hooks and registry providers.
- **P5-04 Search page and query:** form GET, normalized token search, 10/page, empty/no-result states, stale-record filtering, priority order, `no-store` + noindex, result cards, flag check.
- **P5-05 Contact form rendering/submission:** Form Builder renderer RTL, field validation/errors/success, flag gate on render + submission, rate-limit message, admin-only submissions; ensures no upload/payment fields; test spam path.
- **P5-06 Preview and draft mode:** secure staff preview flow (auth + access check), same-origin only, `no-store`/noindex, cookie/query bypass matching Cloudflare rules; author can preview own drafts, cannot preview others'.
- **P5-07 Editorial admin tools:** article SEO preview/checklist panel using shared `auditArticle`/`getEffectiveSeo` (or documented server-side fallback), duplicate-as-draft action if not cut (ownership/reset tests), design-settings/flags admin UX, tags admin UX + inline create check.
- **P5-08 Cache headers and rules:** `proxy.ts` cache/no-store policy finalized; verify origin headers with curl; apply Cloudflare rules; run full cache matrix on staging/prod hostname (HTML, XML, media, `/_next/image`, admin, API, search, tag hub, trending, staff cookie, preview cookie, 404, redirect, disabled flag route).
- **P5-09 Publish freshness end-to-end:** warm cache → admin publish (with tags/trending) → purge log → fresh first request → HIT on repeat; author pending edit does not purge; admin republish does; unpublish/delete removes; slug change redirects and purges old+new; tag metadata/design save/flag toggle send purgeEverything; tag indexability transition; fallback TTL behavior documented.
- **P5-10 E2E expansion:** add search, contact, preview, redirect, tag hub (indexable/thin), trending, design, flags, admin workflow, mobile menu tests; SEO/schema assertions.

Exit gate:

- [ ] SEO checks in [`14-testing-and-launch.md`](14-testing-and-launch.md) section 8 pass; Rich Results Test/Schema Validator evidence recorded for each page type.
- [ ] SRCH integration cases via real `/search` page pass; search response no-store/noindex.
- [ ] Contact form works end-to-end or is cleanly disabled by flag with 404/gate; admin sees submissions; rate-limit response path verified.
- [ ] Cache matrix and publish freshness pass with real Cloudflare; no anonymous `Set-Cookie`/`Vary: Cookie`; staff/preview bypass works; tag/trending/design/flags purge behavior verified.
- [ ] Preview route denies anonymous and unauthorized authors; canonical 308 redirects work behind Cloudflare with Arabic-encoded paths; thin tags noindex, empty trending noindex.

### Phase 6 - Hardening, load, restore drill, and launch readiness (Days 13-15)

Tasks:

- **P6-01 Security hardening:** headers/CSP report-only or enforced (incl. CSS-variable injection method), Cloudflare rate limits verified, login lockout test, upload negative tests, secret scan, `pnpm audit`, firewall/TLS checks, host SSH/unattended upgrades; author permission tests incl. flags/design/trending/tags.
- **P6-02 Full regression:** typecheck, lint, unit, integration, permission suite, Playwright e2e on release build; registry/flag/removal-guard tests; no-engagement check (no counters/analytics requests).
- **P6-03 Performance and load:** Lighthouse/PageSpeed on key pages (home/article/category/tag/trending, mobile/desktop) for default and Kufi font if enabled; fix oversized images/fonts/client JS; k6 origin load test incl. tag hub/trending in scenario mix; tune indexes/queries; record report.
- **P6-04 Restore drill:** full restore of DB + media into a clean staging environment; verify counts, login, images, search, tags, trending, design/flags, contact form; record; verify restic password off VPS; `restic check`.
- **P6-05 Monitoring and alerts:** uptime checks (home + `/api/health`), disk thresholds, backup heartbeat, purge failure alerting, log rotation verified; test one alert if practical.
- **P6-06 README and handover docs:** write implementation README from tested steps; have someone other than author follow it (or self-test clean checkout/staging); plain-language owner guide: how to log in, create author, write/publish, add tags, choose design presets, toggle feature flags safely, pin trending stories, upload image rule, contact submissions, redirects, backups/restores, who to call.
- **P6-07 Content and owner sign-off:** site name/logo, default OG image, policy URLs/contact email (optional), categories, dev/test starter hashtags + production tag plan, pages (about/contact/privacy-policy text reviewed by owner), header/footer/homepage, staff accounts, Search Console verification, final owner walkthrough.
- **P6-08 Launch checklist:** complete [`17-checklists.md`](17-checklists.md); record any accepted low/medium issues; freeze scope; update research log and doc-update note.

Exit gate:

- [ ] Every blocking launch gate in [`14-testing-and-launch.md`](14-testing-and-launch.md) is checked with evidence.
- [ ] k6 report and Lighthouse results recorded (incl. design/font options); restore drill passed.
- [ ] Backup timer and alerts verified; README followed once; owner understands tags, design, flags, trending.
- [ ] Owner signs off content and launch.

### Phase 7 - Launch and post-launch watch

- Follow the launch-day sequence in [`14-testing-and-launch.md`](14-testing-and-launch.md) section 14.
- Submit both sitemaps in Search Console; verify robots, URL inspection, Rich Results, tag hub indexability, trending; check cache matrix on the live domain; confirm next nightly backup and heartbeat; monitor first 24 hours/first week (Cloudflare cache hit ratio, purge failures, search misses, schema errors).
- Hold a 30-minute retrospective against the cut list and backlog; record follow-up tasks with owners; schedule first monthly maintenance and quarterly restore drill.

## 4. Owner dependency timeline

| When | Owner should provide / decide | If late |
| --- | --- | --- |
| Before Phase 0 ends | Domain name, Cloudflare zone access (or a test zone), VPS SSH access or test VPS; confirmation of backup bucket provider | Cloudflare spike cannot be completed; use a test zone or pause caching decision. Do not build around unverified caching. |
| Before Phase 1-2 | Confirm expanded v1 scope vs deadline (if two-week date is fixed, sign off on cut-list deferrals); initial hashtag vocabulary and starter descriptions (optional; dev seed has starter tags) | Schedule shifts or cuts become implicit; stop and get written sign-off rather than guessing. |
| Before Phase 3 | VPS ready; DNS nameservers at Cloudflare; Origin CA cert installed path; private bucket created, scoped keys, restic password stored off VPS; SSH key access | First deploy/backup delayed. |
| Before Phase 4-5 | Brand name, logo (512px+ for schema), default 1200x630 OG image, preferred design preset/font pairing, final color direction if not default Classic, social profile URLs, `SITE_TIMEZONE`, optional `SITE_OG_LOCALE`, optional policy/corrections/masthead URLs and public contactEmail | Use defaults (ChatrixPress, `classic` preset, `sans` pairing/Noto Sans Arabic, UTC, no OG locale, policy URLs/contactPoint omitted from JSON-LD); placeholder images must be replaced before launch. No invented profiles or policy URLs. |
| Before Phase 6 | Arabic content for about/contact/privacy-policy; final review of privacy text; Google Search Console access; staff accounts list; confirm which optional features stay enabled at launch (defaults all on) | Launch slips; default draft content is not acceptable for privacy/contact pages. |
| Launch | Walkthrough and sign-off (article publish/slug redirect, tags/tag hub, design change, flag toggle, trending pin, backups); owner password manager set up for staff credentials | Launch waits. |

Never send passwords, API tokens, private keys, or restic passwords through chat or commit them to docs. Use a password manager or the VPS env files directly.

## 5. Cut list (if the deadline is at risk)

Scope cuts are decided with the owner **before** work is skipped, and the affected docs/definition of done are updated. Do not silently drop an item and later call v1 "done". Some cuts below are reversible soft deferrals using the feature flags from ADR-0006 (data/code stay, public surface hides, flag can be re-enabled later without migration).

### 5.1 Safety floor: never cut or weaken

- Server-side access control and author draft-only guard (or documented fallback); admin-only publish/delete/user management, admin-only flags/design/trending fields, admin-only tag metadata edits.
- HTTPS/Cloudflare Full (strict), SSH key-only, firewall, no public DB/app ports, scoped secrets.
- Media upload validation (no SVG), backup timer, and a **tested restore of DB + media**.
- Permission tests (incl. flags/design/tags/trending field access), cache/purge verification, migrations workflow, contact form validation/rate limit (or flag-off gate).
- Core SEO: automatic metadata/canonical/OG/Twitter, robots, sitemaps (normal + news), and the schema graph (NewsMediaOrganization/Organization, WebSite, WebPage, NewsArticle, BreadcrumbList, CollectionPage/ItemList) — owner-requested v1 scope; thin-page safety (noindex) is non-negotiable if tag hubs ship.
- Arabic-first URL scheme `/article/{id}/{slug}` with canonical 308 by ID; no transliteration.
- Flags are never authorization; access tests still pass with flags off; flag toggles purge everything; hard removal follows the migration/backup/restore contract.
- No view/like counters, engagement tracking, or third-party analytics at launch.
- Health checks, log rotation, uptime monitoring.

### 5.2 Defer in this order (needs owner sign-off)

| Order | Item | What still ships if deferred | Impact |
| --- | --- | --- | --- |
| 1 | Visual polish (animations, extra decorative treatments, preset swatch thumbnails) | Clean default styling, 3 accessible presets, accessible layout | Cosmetic only |
| 2 | "Duplicate as draft" admin action (Should item) | Standard article creation from scratch | Editors lose a convenience tool; no schema impact |
| 3 | Custom admin SEO preview/checklist UI | Server-side `auditArticle()` warnings/field help + effective SEO values shown as field descriptions; same helpers still power public output | Editors see less live preview; checks still exist server-side |
| 4 | `kufiHeadings` font pairing | `sans` pairing (Noto Sans Arabic) only; design setting hidden or locked to `sans` | Fewer typography options; avoids extra font weight if performance budget is tight |
| 5 | Public tag hubs via `tagPages = false` (soft flag deferral) | Managed tags, article `#` chips (non-linked), tag search/aliases, keywords/sitemap news keywords, admin tag curation all ship | No crawlable tag hub pages yet; can be enabled later by flag |
| 6 | `/trending` page via `trendingPage = false` (soft flag deferral) | Homepage "رائج الآن" pinned/active/fallback section, trending badges, article trending fields ship | No dedicated trending page; noindex/empty logic untested in production but code remains; enable later by flag |
| 7 | ~~Manual related-articles override UI~~ (removed by owner request) | Automatic related block/fallback implemented (ADR-0010) | Editors cannot hand-pick related articles; the system chooses them |
| 8 | Category child-category chips and extra homepage tuning beyond required controls | Ordered category sections still work; children reachable via category pages/navigation | Slightly less internal linking |
| 9 | Automatic redirect creation on category/page slug or parent move | Manual Redirects plugin entries + runbook | Admin must add redirects when moving categories/pages/tags |
| 10 | Focal-point-based cropping / non-essential image sizes | Core sizes + `og`; default cropping | Less control over card crops |
| 11 | Scheduled publish/unpublish | Admin publishes/unpublishes manually at the desired time | Loss of scheduling; requires owner approval because it is in the brief |
| 12 | Per-article/page SEO override editing (keep fallback-generated metadata) | Metadata generated from title/excerpt/cover/site settings | Less SEO fine-tuning per article; requires owner approval |
| 13 | Share buttons and/or reading time via flags (`shareButtons=false`, `readingTime=false`) | Core article page without those rows | Small UX reduction; data-free, reversible |
| 14 | Contact form SMTP notifications | Submissions stored and visible in admin | Owner must check admin for messages (already optional in baseline) |
| 15 | Contact form module itself via `contactForm=false` (soft flag deferral) | Contact page shows neutral "form unavailable" text; submissions preserved | Owner loses on-site contact form until re-enabled; needs owner approval |

Do **not** defer early in this order: tag management, automatic SEO/schema graph, Arabic URL scheme, design presets, homepage trending, flags/system. If the deadline cannot absorb the expanded v1, first explain the real 3-week estimate and ask the owner to choose between extending the date and deferring items 1-6/13 of this table (flag-based deferrals are lowest-risk). If deadline pressure remains, the honest options are: extend the deadline, reduce launch content, or add a second experienced builder for independent frontend/deployment tasks. Do not cut testing, restore drills, or security controls to hit a date.

Already outside v1 and not part of the deadline: Cloudflare Access, Sentry, Import/Export, analytics scripts, RSS, video transcoding/thumbnails, newsletter, ads, comments, reader accounts, view/like counters, engagement tracking, arbitrary CSS theme editor, drag-and-drop page builder. Public author pages, URL-based article video (ADR-0009), and direct local video uploads without transcoding (ADR-0010) are in scope.

## 6. Risk register

| Risk | Likelihood | Impact | Mitigation / trigger |
| --- | --- | --- | --- |
| Cloudflare free-plan HTML cache or purge-by-URL behaves differently than planned | Medium | High (core caching architecture) | Phase 0 spike before building; ADR-0002 fallback options; 300s TTL safety net |
| Author draft-only guard cannot be made safe in installed Payload | Low-Medium | High (permissions) | Phase 0 probe; tests first; fallback to official draft-only update constraint + owner notification |
| Next 16.5 / Payload 3.97 / React 19.2 / Tailwind 4.3 incompatibility | Medium | Medium | Pin checked versions; Phase 0 boots admin/build; fallback versions in `03-tech-stack.md` |
| sharp native binary fails in Alpine standalone container | Medium | High (media/images) | Phase 0 minimal container test; use template/Payload-pinned sharp version/build steps |
| Cloudflare rate-limit rule allowance too small for both login and forms | Low-Medium | Medium | Verify in Phase 0/5; prioritize login; combine/choose most important rules; Payload lockout is backstop |
| PostgreSQL 18 volume/PGDATA change or adapter incompatibility | Low | High (data startup/restore) | Verify image env and mount in Phase 0; fallback PG 17.x; test restore |
| **Expanded v1 scope overruns schedule** (Arabic URLs/slug rules, managed tags + hubs, full schema graph, design presets, editorial trending, flags/module system) | High | High (missed launch or rushed security) | Use the realistic 15-day plan; get owner decision early (extend vs sign off cut list); use flag-based deferrals for `tagPages`/`trendingPage`/share/reading time; keep security/SEO/tags core; communicate weekly |
| Arabic URL encoding mismatch across canonical/OG/JSON-LD/sitemap/purge/redirect | Medium | High (duplicate cache entries, broken links, wrong purge) | Centralize in `lib/urls.ts` with `encodeURIComponent` per segment; byte-identity tests; Phase 0 Cloudflare redirect/purge spike; Playwright 308 checks |
| Tag metadata changes leave stale search results (`tagsNorm`) | Medium | Medium | `resyncArticlesForTag` after tag update; tests SRCH-16..18; admin reindex fallback documented; log failure |
| Custom admin UI APIs (SEO preview/checklist, duplicate-as-draft, inline tag create) differ or unavailable in Payload 3.97 | Medium | Medium | Phase 0/1 spike; documented fallbacks (server-side audit/warnings, hide duplicate action, admin-only tag creation); no launch block |
| Rich Results/Schema validator rejects `AnalysisNewsArticle`/`OpinionNewsArticle` or `NewsMediaOrganization` reference form | Low-Medium | Low-Medium | Test in Phase 0; fallback to `NewsArticle` + visible label / inline Organization; record in research log |
| CSS variables on `<html>` blocked by CSP or cause FOUC | Low | Medium (design system) | Phase 0 CSP test; nonce/hash or generated CSS route; variables present in first HTML response; Playwright screenshot review |
| Kufi headings font hurts performance/CLS | Low | Low-Medium | Phase 0 Alpine size check; fallback to `sans` only via cut list item 4; measure Lighthouse |
| Tag deletion guard misses version-table references | Low-Medium | Low-Medium | Verify query across main/versions; at minimum block main rows + document residual; validate before launch with a used-tag deletion test |
| Two-week schedule slips | High | Medium | Cut list with owner sign-off; protect safety floor; communicate early |
| Owner inputs (domain, Cloudflare, VPS, bucket, content, brand/preset, policy URLs) late | Medium | High | Request on Day 1; keep building backend/local; escalate as soon as Phase 3/launch gates depend on them; use safe defaults and omit unverified policy/profile data |
| Restore drill fails or restic password lost | Low-Medium | Critical | Early backup script + drill in Phase 6; off-VPS password copy; heartbeat alert; re-run after schema-removal migrations |
| Scope creep (newsletter, comments, extra integrations, analytics, counters) | High | Medium | Feature playbook requires ADR/owner decision; no-engagement rule explicit; backlog defers all non-v1 items |
| Deploy purge misses old assets/HTML | Medium | High | Deploy runbook purge-all step; test after deploy; keep previous image tag |
| Form spam | Medium | Medium | Cloudflare rate limit, validation, body cap; add Turnstile later via playbook if needed |
| Search `LIKE` slow at scale | Low (v1 archive) | Low-Medium | Measure; add `pg_trgm` GIN indexes via migration/ADR if needed |
| Flag toggle leaves stale cached 200 for disabled route | Low-Medium | Medium | Flag save calls `purgeEverything()`; cache matrix test warms tag/trending/search then disables and confirms 404; 300s TTL fallback |
| Hard removal of a feature breaks a dependency or backup/restore | Low-Medium | High (data loss) | Use doc 19 removal contract: dependency check, migration, pre-deploy backup, restore drill update, never drop data without backup/owner awareness |

## 7. Post-launch backlog (not v1)

Ordered candidates, each to be handled through [`16-feature-addition-playbook.md`](16-feature-addition-playbook.md):

1. Cloudflare Access two-step admin protection (recommended hardening) and/or real TOTP 2FA.
2. Contact form email notifications via official Payload email adapter + SMTP.
3. Import/Export plugin or one-off importer for legacy content; image import respecting local media + backups.
4. Sentry or privacy-friendly error tracking; Cloudflare Web Analytics or similar (update privacy policy and CSP; still no on-page view counters).
5. RSS feed; video transcoding/thumbnail generation if the owner later needs automatic format normalization (direct uploads without transcoding are implemented, ADR-0010).
6. "Submit for review" workflow/status for authors beyond pending drafts.
7. Search relevance/performance (`pg_trgm` GIN indexes, snippet/highlighting, typo tolerance).
8. AVIF delivery after Cloudflare cache-key verification; possibly Payload build-time WebP variants.
9. Additional design presets/typography options via `src/design/presets.ts` + contrast tests (no arbitrary CSS editor).
10. Editorial toolkit extras: story bundles/collections, scheduled pinning windows for trending, article templates, editorial notes.
11. Tag hub enhancements: per-tag hero image/SEO overrides, related tags, tag merge/rename assistant with redirect creation.
12. Media cleanup/orphan reporting, form submission retention policy, EXIF stripping if not done.
13. Second app replica or migration to object storage (requires ADR-0001/0002 updates; shared media and single jobs runner).
14. WAL archiving / smaller RPO; off-site config/secrets backup; object-lock backup bucket.
15. Additional schema types only for real content types (e.g. LiveBlogPosting, FAQ) after Rich Results verification.
16. Newsletter, ads, comments, reader accounts, view/like counters — only if product direction changes; each needs privacy/security/architecture review and an ADR (engagement counters contradict the current no-tracking product stance).

## 8. Phase handoff rules

- Start each task from [`templates/task.md`](templates/task.md); end with [`templates/doc-update.md`](templates/doc-update.md).
- Optional features touched by a task update their `src/features/<key>/manifest.ts` and `REMOVAL.md`; new flags/slots update [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md).
- Update [`17-checklists.md`](17-checklists.md), [`18-research-log.md`](18-research-log.md), and affected docs whenever tested reality differs from the plan.
- Record evidence (commands, status codes, counts, headers) without secrets. A phase is not "done" because code exists; it is done when its exit gate is evidenced.
