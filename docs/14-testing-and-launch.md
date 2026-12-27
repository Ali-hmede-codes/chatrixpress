# 14 - Testing and launch

**Status:** Decided test strategy and launch gates; exact tool commands/limits verified at build. Updated for ADRs 0005-0008 and docs 19-22.
**Related:** [`05-permissions.md`](05-permissions.md), [`06-frontend-blueprint.md`](06-frontend-blueprint.md), [`08-arabic-search.md`](08-arabic-search.md), [`09-caching-and-performance.md`](09-caching-and-performance.md), [`11-security.md`](11-security.md), [`13-deployment-and-operations.md`](13-deployment-and-operations.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md).

**Current evidence (23 Dec 2026, ADR-0015/0016/0017/0018/0019/0020/0021/0022/0023/0024/0025/0026/0027):** 211 unit tests and 35 HTTP integration tests pass; a production build succeeds without database content. The integration suite covers the critical guest/author/admin boundaries, preview, jobs runner auth, search REST routing, encoded Arabic routes, non-canonical 308s, author tag create/update/delete limits, duplicate resets, two inline images in one article, the inline video block (valid URL/upload render and rejected URLs), automatic/editable article SEO fields, automatic excerpt, authenticated hashtag suggestions/alias reuse, direct video upload (including an 11 MB body and byte-range response), video permissions/delete guard, uploaded hero/inline video, automatic related articles, the editorial homepage render, the homepage top layout (new lead-list default, restored ticker section, classic switch, automatic top lead without admin fields), one manual breaking-headline source feeding both the bar and ticker (including a fixture proving an expired row is not rendered), all six selectable homepage section layouts with automatic counts and non-interactive video play indicators (including inline video blocks), public author directory/profile pages (canonical redirects, works, no private account fields), the article author JSON-LD/sitemap, the simplified plain admin login, dynamic site-name branding/titles, API-tab removal, the custom admin dashboard, author admin-route redirects that keep the Articles workspace as the only author content area, and settings pages whose less-used fields are grouped behind collapsibles. Unit coverage now also includes shared section chip construction, child-category sibling navigation, header category ordering/merging and the eight-category cap, custom brand-color validation, quick-news expiry and timestamp stamping, and automatic top lead selection; Chrome/CDP checks covered the custom nav/dashboard at desktop/tablet/mobile, the author-only navigation state, iPhone-style switches, the article tab layout, simplified settings groups, the Media card gallery/grid-table toggle and selectable relation drawer, the Categories/Tags card views and table toggle, Videos cards and the article video picker table, the subcategory chip toggle, child-category-only section, podcast parent+child chips, custom color picker/save, the newest-top-lead order, and cyclic 3D podcast behavior; content-global checks covered meaningful Arabic row labels and collapsed default rows in Homepage, Header, Footer, and Breaking News; Users/Pages card views and the collapsed user public-profile group were also checked at 1600/390; Forms, Form Submissions, and Redirects cards with their table toggles were checked at 1600px, plus redirect cards at 390px; Search Index cards, the table toggle, and the preserved إعادة الفهرسة menu were checked too; article-editor checks covered live word/character/reading stats, the taller writing surface, and public rendering of stored justification classes; the final acceptance audit opened all 19 admin sections at 1600px and 390px with no horizontal overflow, confirmed collapsed advanced groups and five visible Feature Flags switches, verified the 420px/300px editor heights and stats, and confirmed the author account sees only Articles while all 17 other admin section routes redirect to Articles; hashtag suggestions/alias reuse and automatic header category dropdowns were checked via API, Chrome/CDP, temporary 10-root category data (eight visible plus المزيد), and hover/mobile accordion states; the final author-card/page simplification was checked at 1600px and 390px with equal-height unboxed cards, an open profile header, borderless article-rail card, and no horizontal overflow, while the header menu was checked with three temporary child categories and a flat panel/accent/separator style. The Docker/VPS deployment path was checked on 23 Dec 2026 with ShellCheck and `bash -n` on both scripts, `caddy validate` (valid configuration), `docker compose config` in both web-server modes, full multi-stage image builds (`runner` + `migrator`), migrations against a fresh PostgreSQL 18.7 container, first-admin bootstrap (and idempotent skip on rerun), Caddy HTTPS `/api/health`, admin page 200, API login 200, media write access as UID 1000, and a verified `pg_dump`/`pg_restore` cycle. The Nginx mode override (app on `127.0.0.1:4100`, no Caddy container) served `/api/health` on a fresh test stack, and both generated snippets (generic server block and CloudPanel locations) passed `nginx -t` in an nginx:1.29-alpine container. The update script was exercised end to end against a disposable Git clone and local test stack (backup, rebuild, migrations, restart, health, deployed-version write) and its no-op check passed. The host apt/Docker/systemd provisioning path in `setup.sh` has not been run on the production VPS yet. Playwright, full permission/search/tag matrices, load, and restore tests are not yet automated. See [`23-implementation-review.md`](23-implementation-review.md), [`ADR-0010`](adr/0010-simplified-editor-and-uploaded-video.md), [`ADR-0011`](adr/0011-homepage-section-designs.md), [`ADR-0012`](adr/0012-homepage-top-lead-list.md), [`ADR-0013`](adr/0013-manual-ticker-and-breaking-headlines.md), [`ADR-0014`](adr/0014-single-breaking-news-source-for-ticker.md), [`ADR-0015`](adr/0015-cyclic-3d-podcast-carousel.md), [`ADR-0016`](adr/0016-homepage-section-subcategory-targeting-and-chips.md), [`ADR-0017`](adr/0017-custom-primary-and-secondary-brand-colors.md), [`ADR-0018`](adr/0018-24-hour-breaking-news-expiry.md), [`ADR-0019`](adr/0019-automatic-top-lead-stories.md), [`ADR-0020`](adr/0020-custom-admin-shell-and-author-article-workspace.md), [`ADR-0021`](adr/0021-admin-settings-simplification.md), [`ADR-0022`](adr/0022-admin-list-enhancements-and-media-gallery.md), [`ADR-0023`](adr/0023-readable-admin-array-editors.md), [`ADR-0024`](adr/0024-article-editor-polish.md), [`ADR-0025`](adr/0025-header-categories-and-hashtag-reuse.md), [`ADR-0026`](adr/0026-public-author-design-and-header-menu-style.md), and [`ADR-0027`](adr/0027-vps-docker-setup-and-update-automation.md).

**Production/performance check (20 Dec 2026):** the local site was switched from `next dev` to the production build/server after parallelizing the homepage data reads and memoizing shared public reads. Measured production home HTML time was about 146-184 ms warm (previously 226-249 ms), article/category pages about 60-110 ms, and the dev-mode home (1.8-2.7 s) was retired for owner browsing. The production build, all 207 unit tests, all 34 integration tests, and all 13 migrations on a fresh database passed.

## 1. Principles

- Test the **running app** with real PostgreSQL for access control, drafts, hooks, search sync, redirects, and forms. Unit tests alone cannot prove permissions.
- **Fail closed:** a skipped/failing security, backup, or cache-verification test blocks the phase. Do not mark work done on "expected to fail".
- Tests never touch production data, the production Cloudflare zone, or real secrets. Use a dedicated test database and `CLOUDFLARE_PURGE_ENABLED=false` (purge HTTP calls mocked) unless an explicit staging test is being run.
- Every phase ends with: tests run + evidence recorded + docs/research log/checklists updated. Use [`templates/doc-update.md`](templates/doc-update.md).
- Prefer a few high-value end-to-end checks over many brittle UI snapshots. Fix flaky tests instead of retrying them into green.

## 2. Environments and test data

| Environment | Purpose | Notes |
| --- | --- | --- |
| Local dev + local PostgreSQL | Unit, integration, API/permission, Playwright e2e | Separate test database (e.g. `chatrixpress_test`); `DATABASE_URI` points to it only during tests. Seed script is dev/test-only and refuses production. |
| Staging (recommended) | Real Cloudflare cache/purge, TLS, Caddy, backup/restore drill, load test without risking launch content | A second Compose project name or a small staging VPS/zone; if no staging zone is available, run cache/restore/load checks on production VPS before launch during a quiet window with test content only. |
| Production | Launch verification only | Read-only checks/curl headers; never run destructive tests. |

Test fixtures (via seed or test setup):

- One admin user, at least two author users (A and B).
- Nested categories (e.g. `أخبار` parent with `سياسة` child) plus at least 2 other categories.
- Published articles with cover images and varied Arabic text (for search variants), at least 1 featured, 1 breaking, 1 active `trending` with `trendingUntil` in the future, 1 analysis/opinion/interview example, at least 2 articles sharing tags, several drafts, 1 scheduled, enough published items (e.g. 15+) to exercise pagination at 10/page.
- Managed tags: at least one tag with a non-empty description and >=3 published articles (indexable), one tag with description but <3 articles (thin), one tag with no description and >=3 articles (thin), and one unused tag.
- One published page with rich text, one contact page with the seeded form, one redirect row, site settings/header/footer configured, `design-settings` at default `classic`, and `feature-flags` at defaults (all optional flags on).
- Test media: valid JPEG/PNG/WebP/AVIF (small and near-limit), plus invalid samples (SVG, GIF, PDF, HTML disguised as `.jpg`, oversized, tiny, extreme dimensions, multi-page/animated) kept only in test fixtures and never deployed to production media.

Test setup rules:

- Reset/reseed the test database before the suite or isolate tests; never depend on test order.
- Use a fixed test timezone (e.g. `UTC`) unless testing timezone formatting, and frozen/controlled clocks where scheduled publish, 24h breaking windows, or 48h editorial trending windows are tested. Mock time at the helper/job boundary rather than relying on real-time sleeps.
- Capture only status codes and safe response fields in evidence; never print cookies, passwords, tokens, or full secret URLs.

## 3. Tools and planned commands

Versions: `vitest` 5.1.2, `@playwright/test` 1.66.1, `k6` 2.4.0 (verify at build; official k6 release, not npm `k6` package). Planned scripts (final names follow template; see [`03-tech-stack.md`](03-tech-stack.md)):

```bash
pnpm typecheck
pnpm lint
pnpm test            # vitest run (unit + fast integration)
pnpm test:e2e        # playwright test (API/permission + browser e2e against test server)
pnpm build           # production build; must pass without a database
```

- Playwright config starts the app against the test database (or targets an already-running test server) and uses Chromium for CI; WebKit/Firefox optional smoke if available.
- Add a documented single command (e.g. `pnpm test:all`) only if it reliably resets/seeds the test DB itself; otherwise keep steps explicit in the README.
- k6 scripts live under `tests/load/` (or `load/`) and are run manually/from the test host; not part of `pnpm test`.

## 4. Unit tests (Vitest)

| Area | Cases |
| --- | --- |
| `normalizeArabic` / `tokenizeQuery` | All pairs in [`08-arabic-search.md`](08-arabic-search.md), idempotence, empty/punctuation/zero-width, limits (100 chars, 8 tokens), no merging of `ؤ`/`ئ`. |
| Slug generation (`slugifyArabic`) | Arabic title preserves Arabic letters (no transliteration, no `ة`↔`ه` / `أ`↔`ا` / `ى`↔`ي`), diacritics/tatweel/bidi controls removed, Arabic-Indic digits → Western, Latin lowercased, punctuation/hyphen collapsing, empty fallback `news`, max 100, reserved words (`page` for category/tag paths). |
| URL helpers | Article path `/article/{id}/{encodedSlug}` and parse ID/slug segment (valid, missing slug, wrong/old slug, extra segments, non-numeric, leading zeros, bad encoding), author path `/author/{id}/{name-slug}` plus pagination, category nested paths and pagination, tag path + `/page/N`, trending path, encoding/decoding consistent and byte-identical to canonical, absolute URLs with no double slashes, canonical strips query. |
| Date/number formatting | `ar-u-ca-gregory-nu-latn` produces Western digits and Gregorian dates in `SITE_TIMEZONE`; ticker 24-hour clock; Arabic article-count labels; invalid timezone fallback warning; ISO `<time>` values. |
| JSON-LD graph builder | Single `@graph`: `NewsMediaOrganization`/`WebSite` (+SearchAction only when search flag on), `WebPage`/`AboutPage`/`ContactPage`/`ProfilePage`, `CollectionPage`+`ItemList` (omit when empty), `BreadcrumbList` only for visible breadcrumbs, `NewsArticle`/`AnalysisNewsArticle`/`OpinionNewsArticle` mapping + fallback, absolute encoded URLs, ISO dates, author `Person` has name only unless a public author profile URL is supplied, `keywords` plain tag titles, no `interactionStatistic`/ratings/reviews, and serialized JSON escapes `<`/`>`/`&`/U+2028/U+2029. |
| Tag helpers | Title cleanup/leading `#`/max 60; `key = normalizeArabic(title)` duplicate equality; slug collision suffix; alias dedupe/limits; `isTagPageIndexable(tag, count)` (0/1/2 vs 3, empty/whitespace description); tag page count/list shape. |
| Trending helper | `isTrendingActive` with frozen `now`: 48h default, explicit `trendingUntil` future/past, unpublished/future-published ignored; pinned order/dedupe/unpublished skipped; automatic ranking (freshness, breaking, featured, busy tags/categories, ended articles, top-up and cap); the three modes; home fill max 5 without repeating the top block; `/trending` pagination/empty. |
| Design presets/tokens | Every preset has all required tokens; contrast ratios pass (body ≥4.5:1, large ≥3:1, buttons/badges); invalid preset/field falls back to default; no component hard-coded hex (lint/grep check optional). |
| Feature registry/flags | Every module has unique key, valid `dependsOn`, removal doc, existing route wrapper; flag defaults correct; dependency rules reject invalid combinations; disabled slot/sitemap/schema providers return null/omit; no module imports another's private code. |
| Reading time / article type | Word count examples, min 1, Arabic plural forms for 1/2/3-10/11+; `articleType` → label/schema type mapping + fallback. |
| SEO audit helper | Missing/short/long title, excerpt, tags, meta overrides, no headings, missing cover alt; warnings vs errors correct; warnings never block valid publish. |
| HTML/XML escaping | Sitemap XML escapes `&`, `<`, `>`, quotes for Arabic titles; no raw user HTML. |
| Lexical helpers | `lexicalToPlainText` on paragraphs/lists/quotes/links/linebreaks, ignores non-text nodes, caps length; link URL validation rejects `javascript:`, `data:`, `vbscript:`, protocol-relative/external unsafe schemes; safe node allowlist. |
| Redirect target validation | Allows root-relative `/...` (not `//`) and `https://`; rejects dangerous schemes, credentials, control characters, self-redirect/loop cases. |
| Media helper | Chooses preferred size, falls back to largest/original when missing, builds relative URLs; rejects SVG/GIF formats in validation helper. |
| Video URL parser | YouTube watch/youtu.be/Shorts/embed/live → privacy-enhanced embed; Vimeo watch/player/DNT; direct HTTPS MP4/WebM/Ogg; rejects HTTP, credentials, unsafe protocols, invalid IDs and non-video URLs. |
| Cloudflare purge helper | Normalizes/dedupes paths, chunking at the configured limit, timeout/retry behavior, never throws, no token in error/log strings, no-op when disabled. Mock `fetch`. |
| Access predicate helpers (if pure) | Role checks; note real enforcement is tested via HTTP in section 5. |

## 5. Backend integration and permission tests (real app + PostgreSQL)

### 5.1 Permission suite

Implement every case PERM-01..PERM-33 from [`05-permissions.md`](05-permissions.md) as automated HTTP tests using separate authenticated sessions for admin, author A, author B, and anonymous. Use Playwright `APIRequestContext` (or an HTTP client with a cookie jar) against the running test app. These are **not** Local API calls with `overrideAccess: true`; they must exercise REST routes and real cookies.

Also cover:

- First-user bootstrap only on an empty database; subsequent anonymous user creation returns 403; first user gets `role: admin`.
- GraphQL endpoint disabled/not found (or if temporarily enabled during a spike, inherits access rules).
- Duplicate slug not required to be unique for articles; page/category/tag slug uniqueness enforced.
- Deleting a user who owns articles is rejected; deleting the last admin is rejected.
- Authors cannot read other authors' versions or trigger reindex/search admin operations.
- Tags: author can create a tag with generated slug/key and assign tags to own articles; author PATCH/DELETE tag returns 403/404; author cannot change tag title/slug/description/aliases/key; admin can update/delete unreferenced tag; deleting a referenced tag is rejected; author cannot change tags on another author's article; tags flag off does not grant any extra write access.
- Admin-only article fields via direct REST PATCH as author: `featured`, `breaking`, `trending`, `trendingUntil`, `author`, `authorName`, `publishedAt` (per permissions doc) are rejected/ignored with no live change; `relatedArticles` is not writable by anyone; `articleType`, `tags`, `videoFile`, and video URL fields are allowed for own article drafts where the permissions doc allows.
- `design-settings` and `feature-flags`: anonymous/author update returns 403; admin update works; author cannot read admin-only mutation responses; invalid flag combinations rejected with Arabic validation error.
- Forms: submission create works anonymously only through the gated path when `contactForm` flag is on; when off, submission gate rejects; reading submissions returns 403/404 for anonymous/author, admin can read.
- Media: author upload succeeds, author update/delete fails, anonymous upload fails.
- Admin publish/unpublish/delete transitions behave as specified.
- Duplicate-as-draft (if built): author can duplicate only own article; admin any; created doc is draft owned by actor with flags cleared; no purge; direct attempt to duplicate another author's article rejected.

### 5.2 Content lifecycle and hooks

| Test | Expected |
| --- | --- |
| Create draft with missing required fields | Allowed as draft; publish attempt fails validation with Arabic error; nothing public. |
| Admin publishes complete draft | Published, `publishedAt` set, appears publicly, search record created/synced, purge targets logged, sitemap includes it. |
| Admin publishes with explicit `publishedAt` | Value preserved (backdating). |
| Scheduled publish/unpublish | Create schedule → job runner executes at time → correct status, `publishedAt`, search, purge; no duplicate publish. |
| Author edits published article | Pending draft saved; live API/public page unchanged; search unchanged; no purge. |
| Admin publishes pending draft | Live row updated, purge + search updated; `updatedAt` changes in public output. |
| Admin unpublishes/deletes | Public 404/redirect check; search record removed; old URLs purged. |
| Related articles / homepage references to unpublished docs | Filtered/skipped at render; no draft leak, no broken card. |
| Breaking window | Article older than 24h excluded from markers; max 5 newest; unpublished excluded; toggle off hides markers while the ticker remains as latest news. |
| Editorial trending window | Flagged published article active within 48h or explicit `trendingUntil`; expired item excluded after frozen clock; unpublished/draft ignored; no views/likes stored or queried. |
| Homepage trending pins | `trendingStories` order preserved, unpublished skipped, deduped; then flagged, then automatic articles by `trendingMode`; max 5; `showTrending` off hides section; `/trending` link only when `trendingPage` on. |
| Category descendants | Article in child category appears on parent page and child page; pagination counts include descendants. |
| Category rename/move | Old path 404 unless admin added redirect; new path renders; purge targets include old/new/descendants (or documented delegation). |
| Related articles (automatic) | Published candidates ranked by shared-tag count, same category, then newest; current/drafts/unpublished excluded; up to 3; latest published articles fill remaining slots; legacy manual values ignored; flag off hides/skips. |
| Tag create/update/delete | Author create sets slug/key; duplicate key rejected; admin title/slug/description/aliases edit calls `purgeEverything` and resyncs search; referenced delete blocked; unreferenced delete calls `purgeEverything`. |
| Tag indexability transition | Description + published count crossing 3: publish/unpublish purges tag URL + sitemap; rendered robots flips between indexable and `noindex, follow`; thin tag absent from sitemap. |
| Tag slug change | Admin adds redirect row old→new; old `/tag/...` redirects (308/307), new renders; cached old URL cleared by `purgeEverything`. |
| Design settings save | Admin save returns 200 and calls `purgeEverything`; public HTML carries new tokens/data attributes from first response; author/anonymous rejected. |
| Feature flag toggle | Toggle off calls `purgeEverything`; disabled route 404; slot/sitemap/schema omitted; data/admin intact; toggle back on restores route/data; invalid dependency combination rejected. |
| Hooks on draft-only create/save | No Cloudflare purge call, including author edits to tags/trending fields in a pending draft (admin-only fields still rejected for author). |
| Slug/title change while published | Old URL redirects by ID to new canonical; both URLs purged; sitemap has new URL only. |
| Page blocks | Published page renders content/media/form blocks; draft page not public. |
| Globals update | Homepage save purges `/` (+ `/trending` when pins/mode/showTrending changed); header/footer/site-settings/design-settings/feature-flags call `purgeEverything`; logged via spy. |

Run a lightweight purge-call spy (inject a test sink or inspect structured logs) to assert which URLs were requested per change; do not call the real Cloudflare API in this suite.

### 5.3 Media validation tests

- Valid uploads: JPEG, PNG, WebP, AVIF within limits → file written under test `MEDIA_DIR`, sizes generated, relative URLs returned, `/_next/image` serves WebP.
- Invalid: SVG, GIF, PDF, HTML/text renamed `.jpg`, zero-byte, >10 MiB, dimensions <200 px or >10,000 px, animated/multi-page image → rejected with 4xx and Arabic error; no file left behind.
- Filename/path handling: Arabic and space-containing filenames upload, serve, and work through `next/image`; no path traversal via filename.
- Deleting referenced media blocked/warned per implementation; deleting unreferenced media removes files and purges URLs (admin).
- Author upload allowed; author update/delete denied (HTTP tests).

### 5.4 Search, redirects, forms

- Use the SRCH-01..SRCH-20 integration cases in [`08-arabic-search.md`](08-arabic-search.md), including draft exclusion, unpublish/delete removal, pending author draft not indexed, managed tag titles + aliases in `tagsNorm`, tag rename/alias resync, priority `featured ? 10 : trending ? 5 : 1`, `%`/`_`/quote safety, pagination, stale-record filtering on the public page, and search flag off.
- Use the TAG-01..TAG-13 integration/permission cases in [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), including indexability gate, purge on tag metadata, redirect after slug change, and flags off.
- Redirects: admin creates 301 and 302 rows; resolver returns real HTTP redirect with one hop; published page wins over redirect row; invalid targets rejected; loop/self-redirect rejected; redirect create/change/delete purges source path.
- Forms: valid submission stored and visible to admin only; invalid/missing required fields return validation errors (Arabic where rendered); body/field length limits enforced; rate-limit response path shows Arabic message; no upload/payment field types available; contact form works when SMTP is not configured.

### 5.5 Author pages and article video

- `/authors` renders only staff with at least one published article; never renders email, password/session fields, login attempts or private account fields. `/api/users` stays denied to guests.
- `/author/{id}` and wrong/missing/leading-zero slugs 308 to `/author/{id}/{currentNameSlug}`; valid canonical page renders works, job title/bio/avatar (when set), `ProfilePage` + `Person` JSON-LD, and appears in `/sitemap.xml`. Non-writing/non-staff ids and out-of-range pages 404.
- Author profile changes purge `/`, `/authors`, `/sitemap.xml`, old/new author URLs and authored article pages; login-only account updates do not purge.
- Article video URL validation: accepted YouTube/youtu.be/Shorts/Live patterns, Vimeo patterns, and HTTPS MP4/WebM/Ogg; rejects HTTP, credentials, invalid IDs, arbitrary URLs and unsafe protocols. A valid draft accepts `videoUrl`/`videoTitle`; invalid update returns 400.
- Direct video upload (ADR-0010): staff upload MP4/WebM/Ogg to `videos`; real signatures and 200 MiB limit enforced; detected MIME stored; author may create but cannot update/delete; admin delete is blocked while an article hero video uses it; `Accept-Ranges`/206 response works; an 11 MB upload is not truncated by the proxy matcher; non-video bytes with a video MIME are rejected with 400.
- Video rendering check: click-to-play facade, privacy-enhanced iframe insertion only after click, direct native `<video>` path, close button, "فيديو" marker on cards/lead, and video caption/source link. YouTube/Vimeo are not loaded until the reader clicks.
- Uploaded hero video and inline uploaded video blocks: the article page prefers `videoFile` over `videoUrl`; the inline block accepts either a `videos` upload or a validated URL; a published inline block renders the facade/caption in the body and does not load an iframe before activation.
- Inline video block: the fixed-toolbar block menu and `/` command insert a `videoEmbed` block with URL validation; invalid block URLs are rejected with 400; a published inline block renders the facade/caption in the body and does not load an iframe before activation.
- Animated homepage bar: CSS marquee runs forward; no visible pause button (owner request); hover/focus pauses; the duplicate track is hidden/non-focusable; `prefers-reduced-motion` disables the animation while leaving a static scrollable list; in the classic top layout the left ticker rail has no container background/border, a plain red kicker on the left, and no horizontal overflow at 390px.
- Article cards: default `flat` style has no outer border/background/padding, 3:2 media with larger smooth corners, category/type kickers, clamped title/excerpt and bottom-anchored meta; `bordered`/`elevated` remain selectable and still render boxed cards; hover uses only image scale/title color; no horizontal overflow at 390px.

### 5.6 Admin login and light theme

- `/admin/login` returns the light card with the custom ChatrixPress wordmark, welcome intro, form and return-to-site footer; `/admin/forgot` shares the light card and form styling. The admin is locked to light mode even when the OS/browser prefers dark.
- The authenticated dashboard renders the role-aware greeting/quick links, nav brand block, custom header mark and soft collection cards; the nav highlights the current section. Admin-only globals are hidden from author accounts.
- Nav/dashboard/quick-action/upload icons load from `/admin-icons/*.svg` and render through CSS masks; login fields show mail/lock icons. Text/textarea fields have consistent borders, hover/focus and disabled states; the media dropzone shows the upload icon and a primary file-picker button.
- List views render the light table surface, search field, filters/columns chips and primary create button; global settings and article edit forms use the same rounded inputs/buttons. 390px admin login/dashboard have no horizontal overflow.
- Admin avatar uses the local default avatar (no Gravatar request). Branding/copy changes live in `src/components/admin/` and theme tokens in `src/app/(payload)/admin-theme.css`.

### 5.7 Article editor, uploads, and SEO automation

- Article content shows a persistent formatting toolbar with add/blocks/text/align/format groups plus the `/` command menu; headings, lists, checklists, links, uploads and «فيديو مضمّن» are listed. The legacy inline-toolbar selection remains available.
- Media/video upload fields show the light dropzone, upload icon and primary picker; the article cover field links to media and explains the add-new control; the article video upload field opens the video drawer, accepts a file, auto-fills its title, and attaches the created video. The article editor is tabbed (content / advanced / SEO) and the blog content field allows multiple inline images and video blocks.
- Article SEO fields auto-fill on save from title/excerpt/tags/cover; saving a draft with no tags/cover leaves keywords/image empty until those values exist. Updating the title or tags syncs untouched fields; a manual SEO title/description/keywords/image stays custom; clearing a field resets it to automatic. Authors can edit these fields on their own drafts. The article table and versions store the same values.
- The SEO plugin fields remain optional/legacy-compatible; public metadata/keywords output is covered by unit tests and manual HTTP checks. The article page emits `<meta name="keywords">` from the auto/manual field.

## 6. Browser end-to-end tests (Playwright)

Use one desktop viewport and one narrow mobile viewport (e.g. 360x800 and 1280x900) with Arabic locale if helpful. Assert behavior/content, not fragile pixel-perfect screenshots (optional screenshots for review).

### 6.1 Public reader flows

1. Home loads (`200`), `<html lang="ar" dir="rtl">`, header/footer, animated top news bar (no pause button, hover/focus pause, reduced-motion fallback), top layout (`leadListCards` by default: main feature right, 3 "أخبار أخرى" rows left, 4 cards below; or `classic`: transparent left "على مدار الساعة" ticker rail with plain red "آخر الأخبار العاجلة" label and breaking markers, then secondary strip), trending "رائج الآن" section (pinned/active/fallback order, max 5, no view counts), category sections, and the "كتّاب المنصة" strip; click through to article, category, and an author page.
2. Open `/authors` and an author profile: canonical redirect from the id-only URL, profile name/job title/bio, works grid and pagination, no private account data, links back to articles and directory.
3. On an article with an uploaded video or video URL: the facade shows the play button/poster; the embed/native video appears only after click; closing returns to the facade; cards/lead show the "فيديو" marker. On a text article the hero image remains.
4. Article: canonical `/article/{id}/{encodedSlug}`, visible full breadcrumb, title, optional article-type badge, linked byline/author card, formatted date/Western digits, optional reading time, hero image (or video player when set), body renders headings/lists/quotes/links/inline images/inline video blocks, author rail/latest works, linked `#` tag chips (or non-linked when `tagPages` off), share row flag on/off with encoded canonical URL, copy-link button Arabic confirmation, automatic related articles flag on/off, back-to-category. No view/like/reaction/share counts.
5. Category: visible breadcrumb + child category link; article grid order; pagination to page 2, next/previous, page numbers; category page includes descendant article; empty category state (test fixture).
6. Tag hub: indexable tag shows breadcrumb, H1 `# title`, description, article grid, pagination, indexable robots meta; thin tag renders 200 with `noindex, follow` and is absent from sitemap; `/page/1` canonical/redirect behavior; old tag slug redirect row; empty tag state. Flag off → 404.
7. Trending page: `/trending` shows the deduped list for the chosen mode, breadcrumb, pagination; empty state 200 with `noindex, follow`; flag off → 404; never computed from traffic.
8. Search: empty query prompt; variants from SRCH table return article; tag title/alias query finds article; no-results message; pagination preserved query; mixed Arabic/English/numbers query; `%`/long query safe; result links canonical; flag off → 404.
9. Static page/contact: page renders blocks; submit empty form shows accessible Arabic errors; valid submission shows success; admin sees submission in admin; no third-party requests; `contactForm` flag off hides form/submission rejects.
10. 404: unknown path shows Arabic 404 page with 404 HTTP status (check response status, not just UI), no redirect to home.
11. Redirects: old page path redirects with correct status to target (Playwright request with `maxRedirects: 0` or check final URL); old article slug redirects to canonical by ID with encoded `Location`; missing slug/leading-zero ID/extra segment 308 to canonical; malformed/non-numeric ID 404.
12. Design presets: switch `design-settings` to each preset/font/density/header/card variant in admin (staging/test) and verify home/article/category/tag/trending/pages render with CSS variables/data attributes from first HTML, no FOUC/CSP errors, no overflow at 320px; screenshot review for all 3 presets.
13. Mobile: menu opens, traps focus, closes with Escape, returns focus, links work; layout does not overflow horizontally at 320-360 px; RTL scroll direction correct.
14. Security/privacy smoke: public pages set no cookies for anonymous readers; no console errors; no requests to third-party font/script/analytics/share origins except explicitly activated video embeds; no view/like/reaction elements or engagement network calls; no `X-Powered-By` header.
15. Error handling: stop DB or use a test-only forced error route? At least verify error boundary UI via component test/manual; ensure 500 not cached.

### 6.2 Admin and workflow flows

1. `/admin` loads in Arabic RTL; unauthenticated access redirects to login; login with admin works.
2. Admin creates author account; author logs in; navigation shows only allowed items (no users/pages/forms/settings/redirects); hidden routes return 403/404 when visited directly.
3. Author creates draft, uploads media, saves, previews own draft (preview page shows draft, bypasses cache, `no-store`); author tries publish/unpublish/delete controls absent; API attempts covered in permission suite.
4. Admin logs in, sees author draft, previews, publishes; public home/article/category show it after purge (staging cache test or TTL wait in local test).
5. Author edits published article → save draft; public page unchanged; admin sees pending changes, publishes; public page updates. Author also edits tags/articleType in pending draft; live tags unchanged until admin publish.
6. Admin edits homepage global (incl. `showTrending`/`trendingStories`), header/footer, site settings, categories, pages, redirects, tags, `design-settings`, `feature-flags`; changes reflected; purge spy/hook logs correct targets (`purgeEverything` for design/flags/categories/tag metadata/header/footer/site-settings).
7. Admin creates/edits form content fields; submissions list works; `contactForm` flag off behavior verified.
8. Admin schedules an article for a near-future time (test environment with job runner); wait/trigger job; verify publish.
9. Admin flags an article `trending` / sets `trendingUntil` and pins `trendingStories`; home + `/trending` reflect order; expiry with frozen clock; author sees no trending/featured/breaking controls.
10. Admin SEO fields and plugin preview/overview show auto-filled values and allow manual overrides (the custom effective checklist remains a deferred fallback); duplicate-as-draft action (if built) creates draft with flags cleared and no purge.
11. Lexical editor: Arabic typing, fixed toolbar, bold/lists/link/upload image/video block, preview; validation errors Arabic; date picker usable RTL; media picker works; mobile/tablet admin basic usability (not necessarily full authoring).
12. Session/logout: logout invalidates session; accessing admin after logout redirects to login.

## 7. RTL, accessibility, and manual review

- Complete the manual RTL list in [`06-frontend-blueprint.md`](06-frontend-blueprint.md) (header, menus/portals, breaking scroll, cards, article body, share, breadcrumbs, tag/trending, pagination, tables, dialogs, forms, bidi mixed strings, 320 px overflow). Record date/reviewer and screenshots/notes.
- Keyboard-only pass on public home, article, category, tag hub, trending, search, contact form, mobile menu, pagination; visible focus ring; logical tab order.
- Screen reader spot check (NVDA on Windows or VoiceOver) for landmarks, headings, form labels/errors, dynamic status messages, `#` tag chips, trending list.
- Automated checks: optionally add `@axe-core/playwright` only after the dependency-add review; regardless, run Lighthouse accessibility and fix serious issues. No accessibility overlay widgets.
- Contrast and touch-target checks on all 3 design presets; check breaking/trending badges are not color-only; test 320 px with long Arabic headlines under each preset/font pairing.

## 8. SEO and structured data verification

- For seeded home, article (each article type), category (with pagination), indexable tag hub, thin tag hub, trending, static page, search, 404: inspect rendered `<head>` via Playwright/curl for unique title, description, canonical (encoded Arabic `/article/{id}/{slug}`, `/tag/{slug}`, `/trending`), OG, Twitter tags, `og:url` = canonical, absolute `og:image` (1200x630 when available), article published/modified times, `article:tag` from managed tags.
- Parse the single JSON-LD `@graph` block from each rendered public HTML as JSON; assert required nodes and keys (`NewsMediaOrganization`/`WebSite`, page type, `NewsArticle`/subtype, `BreadcrumbList` only when visible, `CollectionPage`+`ItemList` on listings), absolute encoded URLs, ISO dates, `author` without `url`, keywords from tag titles, no `interactionStatistic`/ratings/reviews/citations, and no raw `<`/`>`/`&`/U+2028/U+2029 inside script content. Validate home, one article of each type, category, indexable tag, thin tag, trending, and static page with Google Rich Results Test / Schema Markup Validator before launch; record results.
- Assert article `<meta name="keywords">` is emitted from the SEO keywords field/tag fallback and can be changed by editing the field; search and thin tag/empty trending have `noindex, follow`; 404/500/preview are not indexable.
- Fetch `/robots.txt`; verify `Disallow: /api/` plus `Allow: /api/media/file/`, `/search`, `/admin`, `/next/`; sitemap URLs absolute; `/tag/` and `/trending` are not blocked.
- Fetch `/sitemap.xml` and `/news-sitemap.xml`; validate well-formed XML, namespaces, published-only URLs, lastmod, 48h window, max 1000, `news:language` = `ar`, publication name, `news:keywords` from tag titles (no `#`), encoded Arabic URLs, cache headers. Verify indexable tags only (description + >=3 published) and `/trending` only when enabled with >=1 item are present; drafts/thin tags/pagination/disabled modules excluded. Test empty news sitemap when no recent articles (valid empty `<urlset>`).
- Check redirect status codes (article old/missing/wrong slug/leading-zero ID 308 to exact canonical encoded path; page/category/tag redirect rows 301-type → 308 or 302-type → 307 as documented), canonical consistency, and 404 status for drafts/unknown paths; confirm `Location` preserves percent-encoded Arabic slug through Caddy + Cloudflare.
- After deploy: verify Search Console property, submit sitemaps, robots tester, URL Inspection for an article; check media URLs are crawlable (not blocked).

## 9. Cache and purge verification

Use the matrix, publish-freshness test, and header-behavior test in [`09-caching-and-performance.md`](09-caching-and-performance.md). Run them:

- On staging or a test hostname proxied by Cloudflare (preferred), using real Cloudflare headers.
- Again after production deployment, with `curl -sI`/`curl -s` and recorded outputs.

Required evidence: second-request `cf-cache-status` values for each path (home, article, category, indexable/thin tag hub, `/trending`, sitemaps, media, `/_next/image`, disabled flag route), no `Set-Cookie`/`Vary: Cookie` on anonymous HTML, purge log entry without token, fresh content on first request after publish, bypass for staff/preview cookies, media and `/_next/image` HIT, 404 not cached as 200, tag/trending/design/flag purge behavior, and old-slug 308 not cached as 200.

## 10. Security verification

From [`11-security.md`](11-security.md):

- [ ] Permission suite green (section 5).
- [ ] Login lockout after configured failed attempts; Cloudflare login rate limit returns block/challenge/429 when triggered; normal staff login unaffected.
- [ ] Form submission rate limit triggers; validation still rejects bad payloads.
- [ ] Upload invalid-type/oversize tests pass (section 5.3).
- [ ] Security headers present via HTTPS on public HTML, media, admin (check with curl); HSTS only after HTTPS verified; CSP report-only or enforced with no critical violations on public/admin/preview, including the design CSS-variable delivery method.
- [ ] No third-party analytics/tracking scripts, engagement counters/endpoints, or `interactionStatistic` in JSON-LD; no view/like/reaction UI or network calls.
- [ ] `X-Robots-Tag` noindex on `/admin*` and non-media `/api/*`; not on media files.
- [ ] Flags are not an access-control layer: permission suite passes with all optional flags off; `design-settings`, `feature-flags`, and tag metadata writes are admin-only.
- [ ] TLS Full (strict) valid; HTTP redirects to HTTPS; origin certificate not expired; direct origin ports 5432/3000 unreachable from another host; firewall only 22/80/443.
- [ ] Secret scan: `git grep`/gitleaks-style check for real-looking secrets/private keys; confirm `.env*`, certs, media, dumps are untracked/ignored; confirm no secrets in built client bundles or Docker image history.
- [ ] `pnpm audit` production dependencies reviewed; critical/high fixed or accepted in writing.
- [ ] Preview route: unauthenticated request denied; redirect target validation works; preview secret not logged.
- [ ] Contact form spam/error response reveals no internals; stored XSS attempts in form/article fields render escaped.
- [ ] First-user flow tested on a fresh DB; after first admin exists, public registration fails.

## 11. Backup and restore drill

Follow [`13-deployment-and-operations.md`](13-deployment-and-operations.md) section 11.4 before launch:

- Seed representative content (users, articles with images and managed tags, trending pins, design/flags settings, form submissions).
- Run backup manually, confirm restic snapshot contains dump + checksum + media; run `restic snapshots` and `restic check` (or `check --read-data-subset` as practical).
- Restore into a **clean staging project/environment** with a fresh Postgres volume and media directory; start the app; verify counts (including tags/relationships), admin login, sample media (original + size variants + `/_next/image`), search (tagsNorm/aliases), tag hubs, trending, design settings, feature flags, sitemap, contact form.
- Record snapshot ID, commands, expected vs actual counts, durations, issues, and who verified.
- Verify the restic password copy exists off the VPS. A backup with an unknown password is a failed drill.
- Calendar the next drill (quarterly) and the systemd timer; verify the timer's next run after reboot.

## 12. Load test (k6)

### 12.1 Purpose

Measure the worst-case origin (uncached) capacity of the single VPS and confirm no errors/restarts; estimate edge-cached capacity separately. A simple script is enough; do not run destructive load against Cloudflare.

### 12.2 Preparation

- Use a staging environment or, if unavailable, the production VPS before opening traffic with test content only (never while editors are working).
- Seed production-like content: ~100-300 published articles across categories, images, homepage sections; realistic article lengths.
- Take a DB backup before testing; record VPS specs, image tag, commit, content counts, PostgreSQL settings, and k6 script version.
- Run k6 from the VPS itself or a test host with direct origin reachability (Host/SNI for the domain, trusting/ignoring the Origin CA cert) so requests do not hit Cloudflare cache. Verify responses come from origin (e.g. temporarily use a host header or staging DNS-only route and check `cf-cache-status` absent). Do not bypass origin protection in production if firewall restricts to Cloudflare IPs; run the origin test on a staging host or temporarily allow the test host, then close it.
- Edge test (optional): low-rate k6 through `https://<domain>` respecting Cloudflare terms/rate limits; measure `cf-cache-status` distribution and latency. Skip/stop if Cloudflare challenges the test.

### 12.3 Scenarios and thresholds

| Scenario | Flow | Default ramp | Gate |
| --- | --- | --- | --- |
| `browse` (primary) | Home → article → category → tag hub → `/trending` → home, with 2-5 s think time; include one article image request occasionally | 10 → 50 → 100 → 150/200 VUs, 5-10 min per stage | At agreed target (default 100 VUs for 10 min): `http_req_failed < 1%`; HTML `http_req_duration p95 <= 500 ms`, `p99 <= 1500 ms`; no 5xx beyond threshold; no container OOM/restart. Stretch 150-200 VUs informational/tuning. |
| `search` (light) | `/search?q=...` every few iterations | 10-20 VUs for 5 min | p95 reasonable (< 1 s target), no errors; search is uncached origin work. |
| `images` (optional) | Home + article including a few `/_next/image` and `/api/media/file/...` requests | 20-50 VUs; unique vs repeated URLs | No 5xx; optimizer stable; cache warms; watch CPU/disk. |
| `edge` (optional) | Same browse through Cloudflare, low/moderate RPS | 10-50 VUs, 5 min | Mostly HIT after warmup; no origin overload; TLS/caching works. |

- Adjust target VUs only with recorded rationale (e.g. owner traffic forecast or VPS CPU). Record both passes and failures; if the origin misses the gate, tune indexes/queries/components or downsize images and rerun.
- During tests watch `docker stats`, `docker compose logs`, PostgreSQL connections/CPU, disk, response errors, and Cloudflare analytics (edge test). Stop immediately on errors/OOM or if real users are affected.
- Acceptance: report saved with VPS specs, scenario, VUs, duration, RPS, error rate, p95/p99, cache hit ratio, bottlenecks found, fixes, and final pass/fail. Include results summary in `docs/18-research-log.md` and launch report.

## 13. Launch gates (all must be true)

### Blocking gates

- [ ] Phase 0 Cloudflare cache/purge spike passed and documented; cache matrix passes on staging/production hostname.
- [ ] Permission/access suite passes on the release build; author draft-only guard (or documented fallback) proven by HTTP tests.
- [ ] All content workflows manually verified: create draft → upload → preview → admin publish → homepage/category → author pending edit → admin republish → unpublish → delete → redirect/canonical; plus tag create/assign/indexability transition, trending pin/expiry, design preset save, flag off/on.
- [ ] Public routes and admin flows pass Playwright e2e (home, authors directory/profile, article, category, tag hub indexable/thin, trending, search, pages, contact, 404, redirects, design variants, flag-off 404s, author canonical redirects, video facade activation); RTL manual checklist done; no horizontal overflow at 320 px.
- [ ] SEO checks pass: metadata/canonical/OG/Twitter on all page types; robots, sitemap (incl. indexable tags + enabled trending only), news sitemap, full JSON-LD `@graph` validated; Rich Results Test/Schema Validator results recorded; thin tags and empty trending noindex.
- [ ] Search variants, managed tag titles/aliases, tag rename resync, and draft exclusion verified against real DB; SRCH-01..20 pass.
- [ ] Tag suite TAG-01..13 passes; feature flag on/off/purge/data-persistence tests pass; design preset contrast/RTL/CSP/purge tests pass; trending expiry/pinned order tests pass.
- [ ] No view/like/reaction counters, engagement tracking, third-party analytics scripts, or `interactionStatistic`; privacy policy reflects this.
- [ ] Contact form stores submissions, admin-only read, validation and rate limit verified.
- [ ] Security gates in section 10 done.
- [ ] Production deployment uses exactly `app`, `postgres`, `caddy`; healthchecks green; HTTPS Full (strict); ports/firewall verified.
- [ ] Nightly backup timer installed, one successful run verified, **full restore drill passed**, restic password stored off VPS, heartbeat/alert configured.
- [ ] k6 origin load test passed at target and report recorded; Core Web Vitals lab check recorded (LCP/CLS/INP budgets).
- [ ] Uptime monitoring and disk/backup/purge-failure alerts active; log rotation configured.
- [ ] Owner content ready: site name/logo, default OG image, categories, pages (about/contact/privacy-policy), contact form, header/footer/homepage, at least one admin + author workflow test. Privacy policy reviewed by owner.
- [ ] README tested by someone other than its author or self-tested from a clean checkout/staging, including deploy, backup, and restore steps.
- [ ] No open severity-1/critical defects; known medium/low issues documented with owner acceptance.

### Sign-off

| Area | Owner / verifier | Evidence link/location | Date | Pass? |
| --- | --- | --- | --- | --- |
| Permissions & workflows | Builder | Test run log | | |
| SEO & structured data | Builder | Rich Results + curl outputs | | |
| Cache & purge | Builder | Cache matrix outputs | | |
| Performance & load | Builder | k6 summary + Lighthouse | | |
| Security | Builder | Checklist + scans | | |
| Backup restore | Owner witness / Builder | Restore drill record | | |
| Content & branding | Owner | Site review | | |

## 14. Launch-day sequence

1. Confirm owner sign-offs and freeze content edits except approved urgent items.
2. Take a pre-launch DB dump + run a backup; confirm a recent snapshot exists and `restic snapshots` is healthy.
3. Deploy the release image/migrator using the standard runbook; confirm migrations current; verify healthchecks.
4. Purge everything at Cloudflare (new build assets); smoke test home, article, category, tag hub, trending, search, page, contact, 404, redirect, admin login, media, sitemap, robots, headers, and JSON-LD.
5. Run the cache matrix quickly on production hostname; verify purge/freshness with a harmless test (e.g. edit a draft and publish a scheduled test note, then unpublish/delete test content and purge again) only if acceptable to owner; otherwise rely on staging proof + logs.
6. Confirm rate limits, firewall, TLS, monitoring, backup timer next run, disk space.
7. Verify Google Search Console property; submit `sitemap.xml` and `news-sitemap.xml`; run robots tester and URL Inspection; confirm no crawl blocks for CSS/JS/images. Start Rich Results validation if not already done.
8. Announce soft launch to owner; monitor dashboards/logs actively for the first hours. Keep previous image tag ready for rollback.
9. Rollback triggers: public 5xx spike, broken admin/publishing, cache serving wrong/private content, security incident, data corruption. Roll back app image + purge; restore DB only if migration/data damage (per runbook).

## 15. Post-launch checks

| When | Check |
| --- | --- |
| First hour | Home/article/category/tag/trending/admin/media/sitemaps 200; cache HIT on repeat; no error spikes; contact form works; redirects/canonicals/schema correct post-deploy; no third-party requests. |
| First 24 hours | Next nightly backup success + heartbeat; Search Console crawl/coverage starts; 404 spikes; admin login/lockout logs; contact form submissions/spam; container restarts/memory; disk. |
| First week | Google indexing of home/articles/categories; sitemap processing in Search Console; Rich Results/structured data errors; Core Web Vitals lab recheck and any field data when available; Cloudflare cache hit ratio and origin load; host updates/rebuild schedule; purge failures; review owner feedback and log follow-ups. |
| Monthly | `pnpm audit`, patching routine, `restic check`, review snapshots/disk; quarterly restore drill. |

## 16. Defect severity and stop-ship rules

| Severity | Examples | Rule |
| --- | --- | --- |
| Critical | Draft/private content exposed publicly; author can publish/delete/escalate; admin takeover; secrets leaked; DB/media unrecoverable; site down; cached private/admin data | Stop and fix before any deploy; incident process. |
| High | Broken publish/purge freshness; public article/canonical/redirect broken; sitemap/robots broken; backup failing; upload validation bypass/XSS; cache serves stale private data | Fix before launch; no waiver without owner + ADR-level note. |
| Medium | RTL layout bug on common screen; accessibility blocker on a main flow; search misses required variants; non-critical 404 metadata | Fix before launch if feasible; otherwise documented with owner acceptance and dated follow-up. |
| Low | Cosmetic spacing, copy tweaks, minor enhancements | Backlog. |

## 17. Evidence pack (kept with launch report, not in git if it contains sensitive URLs)

- Test run summary (suites, pass counts) and permission/search/tag/flag/design/trending/cache test outputs.
- JSON-LD/Schema validator and Rich Results Test results for each page type.
- Cache matrix headers and publish freshness logs (redact tokens/cookies).
- k6 summary + Lighthouse/PageSpeed reports and screenshots of key pages (mobile/desktop).
- Rich Results/Search Console/robots tester screenshots.
- Restore drill record (snapshot ID, counts, durations, verifier).
- Security scan/audit outputs and owner sign-off.
- Research log updates and final `docs/templates/doc-update.md` note.
