# 00 - Project brief (normalized)

**Status:** Decided, with listed conflicts resolved.
**Source:** attached brief `arabic-press-ai-brief (1).md`, read 18 Dec 2026.
**Authority order when documents disagree:** this normalized brief and its linked ADRs override the original brief where a conflict is explicitly recorded below. Current official vendor documentation overrides all planning docs for technical facts, but any resulting plan change still needs a docs update and ADR if it changes a **Decided** item.
**Implementation status (19 Dec 2026):** backend and public frontend are implemented locally and reviewed in [`23-implementation-review.md`](23-implementation-review.md). Launch is not complete; deployment, Cloudflare, backups, and the full test matrix remain open.

## 1. Product in one paragraph

A fast Arabic news and press website. Readers are anonymous and read published articles without accounts. Only staff log in, through Payload's own authentication, with exactly two roles: **admin** and **author**. The public site is fully Arabic and RTL, with a matching Arabic RTL admin. An admin controls accounts, publishing, site structure, hashtags/keywords, curated design presets, feature flags, editorial trending selections, layout, media, forms, and redirects. Authors write and edit their own articles, upload media, and may create/assign tags, but cannot publish, delete, edit/delete tags, manage users, change settings/layout/design, or see other authors' drafts. There are no view counters, likes, or reader engagement tracking.

## 2. Goals and constraints

- Build a production-ready v1 in about **two weeks**. This is tight; the cut list in [`15-roadmap-and-backlog.md`](15-roadmap-and-backlog.md) is part of the plan, not an afterthought. The owner's added v1 scope (Arabic-first `/article/{id}/{slug}` URLs, managed hashtags and tag hubs, full SEO automation/schema graph, curated design presets, editorial trending and writing tools, public author pages, URL-based article video, and the feature-module/flag system) makes comfortable delivery closer to **3-4+ weeks**; see roadmap sections 1 and 5.
- Low cost: one Contabo VPS (4+ vCPU, 8 GB RAM, Ubuntu LTS, Europe), free/cheap tools, Cloudflare free plan.
- One Next.js App Router + TypeScript application contains the public site, the Payload admin, and Payload's API routes. **No separate backend API.**
- Official Payload Website template is the starting point, converted from its default database to PostgreSQL and deeply adapted for Arabic RTL and news.
- Exactly three Docker Compose services: `app`, `postgres`, `caddy`.
- Public pages and images are cached at Cloudflare and refreshed on publish.
- No WordPress, Strapi, NextAuth/Auth.js, Redis at launch, Payload Stripe/Ecommerce/Multi-Tenant plugins, or S3 storage adapter in v1.
- No reader accounts, comments, paywall, mobile app, multi-language content, e-commerce, multi-tenancy, push notifications, newsletter, RSS, view/like/reaction counters, or reader engagement tracking in v1. No arbitrary CSS/HTML theme editor or drag-and-drop page builder. Public author pages and article-level external video links are included by owner request (ADR-0009).
- Secrets only in environment files outside git. Never in docs, chat, logs, or Docker build args.

## 3. Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16.5.x, React 19.2.x, TypeScript, App Router |
| CMS/admin | Payload CMS 3.97.x with `@payloadcms/next` and `@payloadcms/db-postgres`; Lexical rich text |
| Database | PostgreSQL 18.x in the `postgres` container, named volume |
| Styling | Tailwind CSS 4.x + shadcn/ui RTL, logical properties, self-hosted Noto Sans Arabic (optional Noto Kufi Arabic headings via design preset) |
| Media | Local persistent VPS directory `/data/media` mounted from host, served through Payload's media route and Next image optimization, cached by Cloudflare |
| Edge | Cloudflare free plan, proxied DNS, Cache Rules, rate limiting, TLS |
| Origin edge | Caddy 2.11.x: HTTPS, reverse proxy, security headers, access logs |
| Containers | Docker multi-stage build with Next standalone output; Docker Compose |
| Backups | Host timer runs `pg_dump -Fc` + `restic` encrypted snapshot of DB dump and media to a private S3-compatible bucket |
| Tests/tools | Vitest, Playwright, k6 (load), official `restic`; exact versions re-checked at build |

Full versions, package budget, licenses, and accepted/rejected libraries are in [`03-tech-stack.md`](03-tech-stack.md).

## 4. Roles and goals (summary)

| Role | Can | Cannot |
| --- | --- | --- |
| Reader (anonymous) | Read published pages, search, share links, submit contact form | Log in, register, see drafts, use admin/API write routes |
| Author | Log in; create drafts; upload media; create/assign existing or new tags to own articles; view/edit own articles (own drafts and own published articles as pending draft changes); preview own drafts | Publish, unpublish, schedule, delete, see other authors' articles/drafts, edit/delete tags or tag metadata, manage categories/pages/globals/forms/redirects/users/settings/design/flags, set admin-only article flags (`featured`, `breaking`, `trending`, `trendingUntil`), or change the `author` field |
| Admin | Everything: staff accounts, all content, publish/unpublish/schedule/delete, categories, tags and tag metadata, pages, homepage/trending layout, header/footer/settings, design presets, feature flags, media, forms/submissions, redirects, search reindex, redirects, settings | Nothing product-related is restricted; secrets are still handled through env and not visible in the admin |

Detailed matrix and server-side rules: [`05-permissions.md`](05-permissions.md).

## 5. Public pages (v1)

- Home `/`
- Article `/article/{id}/{arabic-slug}` (e.g. `/article/1234/أخبار-الاقتصاد-اليوم`)
- Authors directory `/authors` and author profile `/author/{id}/{author-name-slug}` with `/page/{n}`
- Category `/category/{nested/path}` with pagination `/category/{nested/path}/page/{n}`
- Tag hub `/tag/{arabic-slug}` with pagination `/tag/{arabic-slug}/page/{n}` (feature `tagPages`; indexable only with a description and 3+ published articles)
- Trending `/trending` (feature `trendingPage`; "رائج الآن" list, manual and automatic, not traffic-computed)
- Search `/search?q=...`
- Static pages from the `pages` collection: `about`, `contact`, `privacy-policy` (path `/{slug}`; Arabic slugs also allowed)
- Contact form is a Form Builder form embedded in the contact page
- Custom Arabic 404
- `/sitemap.xml`, `/news-sitemap.xml`, `/robots.txt`

Not in v1: RSS, comments, reader accounts, newsletter, view/like counters, analytics/tracking scripts, arbitrary theme builder or page builder. Public author profiles, the `/authors` directory, and article video are in scope (ADR-0009); direct local video uploads without transcoding are in scope per ADR-0010. Ads and one optional ad network are in scope per ADR-0036. Public routes are dynamically rendered and cached at Cloudflare per ADR-0002.

## 6. Admin features (v1)

- Arabic RTL admin; light-only branded shell with a custom grouped navigation, custom dashboard, iPhone-style field switches, shared theme tokens, advanced settings grouped behind collapsed sections, a Media card gallery, Categories/Tags/Videos/Users/Pages/Forms/Redirects/Search card views, readable collapsed array editors for Homepage/Breaking News/Header/Footer, live article-editor stats with public alignment/indent support, automatic header category dropdowns, and hashtag suggestions/reuse, with table toggles and working relation pickers (ADR-0020, ADR-0021, ADR-0022, ADR-0023, ADR-0024, ADR-0025). Authors get an Articles-only workspace; admins keep all tabs grouped. Arabic labels and validation remain.
- Payload login with sessions, secure cookie, lockout after failed attempts, Cloudflare rate limiting on login.
- Posts adapted to **Articles** with drafts, version history, preview, scheduled publish/unpublish, article type (`news`/`analysis`/`opinion`/`interview`), and admin-only trending fields.
- Categories with parent/child nesting and breadcrumbs.
- Managed hashtags/keywords collection (`tags`) with article relationships (max 10), `#` chips, existing-tag suggestions/reuse, optional tag hubs, and search aliases.
- Media library with local storage, automatic sizes, focal point, captions/alt text.
- Homepage controls (top layout, trending section/pins, category sections, breaking toggle) and the separate **الأخبار العاجلة** manual headline list. The top lead stories are automatic newest published articles from all categories; manual main/secondary picks were removed (ADR-0019).
- Curated design settings: preset, font pairing, density, header style, card style; changes apply through CSS variables and purge all cached HTML.
- Feature flags and a typed feature-module registry so optional features (search, contact form, tags, tag pages, breaking, trending, trending page, related articles, share buttons, reading time) can be toggled off safely without data loss; removal contract documented in [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md).
- Editorial toolkit: effective SEO/checklist panel in the article editor, preview, revisions, scheduled publish, "duplicate as draft" (Should item), and automatic related articles.
- Pages with a small layout builder (rich text/content, media, contact form).
- Header (automatic top-level category dropdowns capped at 8 plus المزيد, with position/order controls), footer, and site settings globals (including optional editorial policy/corrections/masthead URLs).
- SEO fields plugin with automatic article fill and editable overrides (kept in sync while untouched), Redirects plugin, Search plugin with Arabic normalization, Nested Docs plugin, Form Builder plugin.
- First admin created through Payload's first-user screen; no public sign-up.

## 7. Article fields

Title, short summary (auto-filled from the body when empty), Arabic slug, cover image + caption, optional external video URL/title or direct local video upload, Lexical body with fixed formatting toolbar, inline images and inline video blocks, one category, managed tags relationship (max 10, displayed as `#` hashtags; free-form hashtag input suggests/reuses existing tags and creates missing tags), automatic author + stored author name, published date, last updated date, article type, admin-only featured/breaking flags, admin-only editorial trending flag + optional expiry, automatic related articles, auto-filled editable SEO title/description/keywords/image, status (`draft`/`published`).

## 8. Home page

- Optional breaking-news markers (`breaking` flag): published articles with `breaking = true` and `publishedAt` inside the last 24 hours, newest first, max 5, controlled by a homepage toggle; they are highlighted/tagged inside the animated bar and, in the classic top layout, inside the "على مدار الساعة" ticker.
- Animated top news bar: up to 10 headlines moving left-to-right on a transparent/no-container bar; manual breaking rows from **الأخبار العاجلة** are prepended with the red "عاجل" label. Pauses on hover/focus, static scrollable fallback under reduced motion.
- Main story: automatic newest published article from all categories, skipping an active breaking story for the lead slot so the same story is not repeated against the ticker highlight; no admin pin.
- Top layout (`homepage.topLayout`): default `leadListCards` — main story as the large feature, up to 3 secondary "أخبار أخرى" rows, up to 4 more cards below (newest published articles from all categories, de-duplicated, max 8), no visible heading, plus a transparent "على مدار الساعة" ticker left rail beside the top block on desktop (five rows; stacked below at ≤1100px). `classic` — main story right + transparent left "على مدار الساعة" ticker rail (latest 8 + breaking, newest breaking highlighted), followed by the compact "أخبار أخرى" strip. Manual **الأخبار العاجلة** admin rows appear at the start of both the top bar and ticker.
- Secondary stories: automatic next newest published articles, up to 4, filling the top design's rows/cards and, in `classic`, the "أخبار أخرى" strip; no admin pin.
- Trending section "رائج الآن" (`trending` flag): up to 5 articles by `homepage.trendingMode`: `mixed` (default: pinned `trendingStories`, then active flagged articles, then automatic ones), `auto`, or `manual` (ADR-0034); link "المزيد" to `/trending` only when `trendingPage` is enabled. Never computed from views/likes.
- Category sections: admin-ordered list of categories each with a display design; top-level categories are added automatically (up to 8) and a removed row is remembered as excluded, while child categories can still be added manually. `cards` shows 2–8 manually chosen articles, the six reference designs use automatic counts (8/8/6/5/4/5). Each section shows latest published articles from that category **and its descendants**.
- "كتّاب المنصة" authors strip after category sections, linking to public author profiles and `/authors`.
- All selections are filtered to currently published articles at render time. Draft/unpublished references are skipped, never shown.
- Admin saves to guest-facing globals trigger a cache purge; changes that affect every page (header/footer/site-settings/design/feature flags) trigger purge-all.

## 9. Arabic and RTL requirements

- `<html lang="ar" dir="rtl">` on all public pages.
- Payload admin in Arabic and RTL via official Arabic translations.
- Self-hosted Arabic font (Noto Sans Arabic variable default; optional Noto Kufi Arabic for headings via design settings); no runtime requests to Google Fonts or other font CDNs.
- Use logical CSS (`ms-`, `me-`, `ps-`, `pe-`, `start-*`, `end-*`, `text-start`, `text-end`) instead of left/right.
- Flip directional icons (`rtl:rotate-180` or equivalent) and test menus, sliders, dropdowns, tables, pagination, breadcrumbs, and dialogs by hand.
- Mixed Arabic/English/number text must render in the correct order (test bidi in titles, summaries, bylines, dates, and captions).
- **Numbers:** Western digits `0-9` by default (use `Intl` locale `ar-u-ca-gregory-nu-latn` or `ar` + `numberingSystem: 'latn'`).
- **Dates:** Gregorian by default; timezone configurable with `SITE_TIMEZONE` (default `Asia/Beirut`, chosen by the owner on 29 Dec 2026).
- **Article URLs:** numeric ID + Arabic slug in `/article/{id}/{arabic-slug}`. Slugs are never transliterated to English; articles, categories, tags, and pages keep Arabic letters as written (URL-encoded on the wire). Wrong/missing/old slugs for a published ID redirect to the canonical `/article/{id}/{current-slug}`.
- **Search:** Arabic spelling variants normalized (see [`08-arabic-search.md`](08-arabic-search.md)).

## 10. SEO requirements

- Title, description, canonical, Open Graph, Twitter card on every public page via Next Metadata API, generated automatically from content/site settings. Article SEO fields are auto-filled on save and kept in sync while untouched; editors can override them at any time. See [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md).
- `sitemap.xml` with home, published articles, categories, published pages, indexable tag pages (description + 3+ published articles), and `/trending` when enabled with at least one item.
- `news-sitemap.xml` with articles from the last 48 hours, max 1,000, correct Google News namespace and publication language `ar`; tag names feed optional `news:keywords`.
- `robots.txt` blocks `/admin`, `/api/` except public media, `/search`, and preview/internal routes; lists both sitemaps; never blocks `/tag/` or `/trending` or `/_next/static`/`/_next/image`.
- A per-article editable `<meta name="keywords">` field auto-filled from managed tags (owner request; major search engines ignore it). JSON-LD keywords, `article:tag`, and news sitemap keywords continue to use managed tag titles.
- JSON-LD graph on public pages: `NewsMediaOrganization`/`Organization`, `WebSite`, `WebPage`/`AboutPage`/`ContactPage`/`ProfilePage`, `NewsArticle` (`AnalysisNewsArticle`/`OpinionNewsArticle` where validated, fallback `NewsArticle`) with author `Person` profile URL when available, `CollectionPage` + `ItemList` on listings, and `BreadcrumbList` wherever a visible breadcrumb exists. One `@graph` per page, escaped serialization, validated before launch. No fake ratings/reviews/citations, no `interactionStatistic`.
- Clean, readable Arabic-first URLs; redirects when URLs change:
  - article slug changes redirect by ID to canonical `/article/{id}/{current-slug}`;
  - page/category/tag slug changes and arbitrary paths use the Redirects plugin (tags have no ID, so a tag slug change needs an admin redirect row);
  - redirects are true HTTP redirects, not client-side screens.
- Editor-facing SEO automation in admin: auto-filled editable article meta fields, computed title/description/URL/OG/schema fallbacks, and pre-publish warnings (non-blocking), backed by the same pure helpers used for public output.
- Fast mobile pages; target "good" Core Web Vitals at the 75th percentile: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1.
- RSS is out of scope for v1. Author profile pages, an `/authors` directory, article video links, and validated inline video blocks in article text are now in scope (ADR-0009).

## 11. Performance and caching requirements

- Public pages are cached at Cloudflare and refreshed on publish/unpublish/delete/settings changes. Design-preset, feature-flag, and tag-metadata changes trigger purge-all. Origin renders dynamically on cache misses.
- No page data is read from a browser API; public pages use Payload Local API on the server with `overrideAccess: false`.
- Next/Image processes local media and serves modern WebP by default (AVIF is deferred until Cloudflare caching behaviour is verified); non-hero images are lazy-loaded by default; above-the-fold hero uses `priority` and correct `sizes`.
- Database indexes cover article slug, publication date, status, category, tags relationship, trending listings, and breaking/featured listing queries.
- App container holds no unique data: PostgreSQL lives in a named volume, media in a host directory, generated image cache is recreatable, and Cloudflare holds the main cache.
- A simple k6 load test runs before launch and its results are recorded.

## 12. Security requirements (summary)

- Strong staff passwords, no public sign-up, Payload login lockout, Cloudflare rate limiting on login and form submissions.
- Server-side access control for every collection/global; UI hiding is not security.
- Secrets in env files only; `.env` files excluded from git and Docker build context.
- Host firewall allows only SSH, HTTP, HTTPS. PostgreSQL has no published port in production Compose; only loopback during the build-time DB step if that step is needed (it is not needed with the chosen cache model).
- Media upload types and sizes restricted; no SVG uploads.
- SSH keys only, password login disabled.
- Private backup bucket, scoped keys, encrypted restic repository.
- Security headers at Caddy/Next; strict CSP tested and rolled out carefully (start report-only if it would block launch).
- Design settings and feature flags accept only allowlisted option keys, never arbitrary CSS/HTML/scripts; tag/SEO values are validated and output-escaped; JSON-LD is escaped (`<`, `>`, `&`, U+2028/U+2029).
- No view/like/reaction counters, no tracking scripts, no reader analytics, and no third-party embeds at launch.
- Dependency audit before launch and monthly updates after.

Full controls: [`11-security.md`](11-security.md).

## 13. Resolved conflicts with the original brief

| # | Original brief | Resolution | Record |
| --- | --- | --- | --- |
| C1 | Media in Contabo Object Storage via S3 adapter; backups only dump PostgreSQL; media already in bucket | **User changed media to local persistent VPS storage.** Local media is not protected by VPS snapshots on Contabo unless separately configured, and is lost if the VPS is lost. Off-site backup of both DB dump and media is now mandatory. S3 adapter is removed from v1 dependencies. | ADR-0001 |
| C2 | "Built-in SEO tools (... structured data)" | Next.js provides Metadata API, sitemap/robots conventions, and JSON-LD support via script tags, but not an automatic structured-data generator. Build a typed SEO/schema graph builder with automatic fallbacks and admin preview. | [`07-seo-and-redirects.md`](07-seo-and-redirects.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md) |
| C3 | "robots file that blocks the admin and the API" | Public images are served from Payload's `/api/media/file/{filename}` route with local storage. Fully blocking `/api/` would also block Google from fetching article/OG images. Resolution: `Disallow: /api/` plus a more specific `Allow: /api/media/file/`; all other API paths stay blocked. | [`07-seo-and-redirects.md`](07-seo-and-redirects.md) |
| C4 | "Enable shadcn/ui RTL option; existing components need migration" | Current shadcn docs say automatic transformation applies to projects created with `shadcn create` and new styles. Existing components are migrated with `shadcn migrate rtl`; calendar, pagination, and sidebar need manual checks; icons need manual flipping. The template's styles also need manual RTL adaptation. | [`06-frontend-blueprint.md`](06-frontend-blueprint.md) |
| C5 | Two-week plan puts storage/S3, roles, etc. late and implies static generation | Author draft workflow and cache purge must exist before content entry. Caching uses Cloudflare in front of a dynamic Next origin (ADR-0002) so the container stays stateless and image builds need no database. | ADR-0002, roadmap |
| C6 | "Readers see pages generated statically or cached and refreshed on publish" | Satisfied by Cloudflare edge caching with publish-triggered purge and a short edge TTL fallback. Next.js page-level ISR is deliberately not used in v1. | ADR-0002 |
| C7 | "Leave no sensitive data in project files/chat" + build may need memory | No secrets in docs or build args. All credentials live in `/srv/chatrixpress/.env` and root-only backup env files. | [`12-configuration-and-env.md`](12-configuration-and-env.md) |
| C8 | Suggested Sentry plugin (optional) and Import/Export (later) | Not installed in v1. Revisit after launch using the feature playbook. | [`03-tech-stack.md`](03-tech-stack.md) |
| C9 | Original brief had simple free-text tags, no tag pages, fixed design, `/articles/{id}-{slug}` URLs, and no trending/feature-flag scope | Owner expanded v1: Arabic-first `/article/{id}/{slug}` URLs; managed hashtags/keywords with quality-gated `/tag/...` hubs; automatic SEO/schema graph; curated design presets; editorial trending and writing tools; modular features with safe flags and removal contract. No view/like counters. **Schedule impact is real:** comfortable delivery is 3-4+ weeks; cut list updated. | ADR-0005..0008; docs `19`-`22` |

## 14. Defaults chosen (owner may change without blocking)

| Decision | Default | Where recorded |
| --- | --- | --- |
| Authors publishing | No; admin only | ADR-0003 |
| Author editing published articles | Allowed, but saved as pending draft versions; live article unchanged until admin publishes | ADR-0003 |
| Article URL | `/article/{id}/{arabic-slug}`; wrong/missing/old slug redirects 308 to canonical | ADR-0005 |
| Category URL | `/category/{nested-path}` | ADR-0004, `04`, `07` |
| Tag URL | `/tag/{arabic-slug}`; indexable only with description + 3+ published articles | ADR-0007, `20` |
| Article tags | Managed `tags` relationship; max 10; `#` chips; no view/like counts | ADR-0007, `20` |
| Trending | Mode `mixed`/`auto`/`manual`; editorial `trending`/`trendingUntil` (default 48h), homepage pins max 5, automatic ranking without reader data, `/trending` when enabled | ADR-0008, ADR-0034, `22` |
| Design presets | `classic` / `modern` / `bold`; font pairing `sans` / `kufiHeadings`; density comfortable/compact; header standard/centered; cards flat (default, borderless editorial)/bordered/elevated | ADR-0008, `22` |
| Feature flags | Optional modules all enabled by default; admin-only flags; disabling hides public surface but preserves data | ADR-0006, `19` |
| Date/time display | Gregorian, Western digits, `SITE_TIMEZONE` env; default `Asia/Beirut` | `06`, `12` |
| Homepage page size | main 1 + secondary up to 4 + ticker latest 8 (plus breaking rows) + trending up to 5 + category sections default 4 each | `04`, `06`, `22` |
| Category page size | 10 articles per page | `06` |
| Breaking window | 24 hours from `publishedAt`, max 5 | `04`, `06` |
| Related articles | Manual up to 3, fallback latest 3 in same category | `04`, `06` |
| Search results | 10 per page, max 8 query tokens, `noindex` | `08` |
| Backup retention | 14 daily snapshots + 4 weekly snapshots (optional), restic prunes | `13` |
| Backup target | Private S3-compatible bucket (Contabo Object Storage or Backblaze B2); verify current pricing/limits | ADR-0001, `13` |
| Off-site encryption | restic repository password stored outside VPS + repo; copy in owner's password manager | `13` |
| Media upload max | 10 MiB per file, JPEG/PNG/WebP/AVIF only; no SVG/GIF/PDF | `10` |
| Admin panel path | `/admin` | `06` |
| Contact form | Stored submissions; email notification optional via SMTP env | `04`, `13` |

## 15. Open (non-blocking) items for the owner

The builder uses the default and continues. None of these blocks documentation or the first implementation phases.

1. Site name, logo, brand colors, preferred design preset, and final font choice (default: "ChatrixPress" as temporary name, `classic` accessible preset, Noto Sans Arabic; optional Kufi headings).
2. Domain name and Cloudflare account/zone access.
3. Initial category list (default seed: أخبار، سياسة، اقتصاد، رياضة، ثقافة، تكنولوجيا with a `سياسة` child under `أخبار` for testing nesting).
4. `SITE_TIMEZONE` for displayed dates: settled, `Asia/Beirut`.
5. Whether authors should stay draft-only forever or later gain a "submit for review" state (not in v1).
6. Backup bucket provider and the owner's secure storage location for the restic password.
7. Optional Cloudflare Access two-step login for admin (not required at launch; see security doc).
8. Whether to enable email notifications for contact form submissions (default: stored in admin only).
9. Initial hashtag vocabulary and starter descriptions (default: empty in production; editors create tags as needed; dev/test seed may include a few starter tags).
10. Editorial policy/corrections/masthead page URLs and public contact email for the organization schema (optional; omitted when empty).

## 16. Definition of done (v1)

Adapted from the brief to the local-storage decision. Every item is checked in [`17-checklists.md`](17-checklists.md).

- [ ] Public site opens in Arabic RTL on phone and desktop; admin is Arabic RTL.
- [ ] Admin creates an author account; author can log in and cannot see other authors' drafts.
- [ ] Author can create/save a draft and upload an image; author cannot publish, unpublish, delete, manage users/categories/pages/settings/redirects, or change the author field (verified by direct API calls, not only the UI).
- [ ] Admin can preview, publish, schedule publish/unpublish, unpublish, and delete an article.
- [ ] A published article appears at `/article/{id}/{arabic-slug}`, on the home page, in its category (and parent category) page, and on affected tag hubs after publish; wrong/old slugs 308 to canonical.
- [ ] Author edits to a published article stay pending and do not change the live page until the admin publishes.
- [ ] Tags: author can add/select tags while writing; admin can curate/rename/delete unused tags; duplicate spelling variants blocked; `#` chips link to tag hubs; thin tag hubs are `noindex` and excluded from sitemap; qualifying hubs are indexable.
- [ ] Homepage shows trending according to the chosen mode (manual, automatic or both) and hides sections per flags; `/trending` works when enabled; no view/like counters or tracking scripts exist.
- [ ] Admin can change design preset/font pairing/density/header/card style; public pages update after purge-all, pass contrast/RTL checks, and accept no arbitrary CSS/HTML.
- [ ] Feature flags: turning off each optional module returns its routes to 404, removes its public slots/sitemap/schema entries, purges cache, and preserves data when re-enabled; admin-only update enforced; removal contract documented.
- [ ] Arabic search finds articles across alef/taa marbuta/haa/yaa/alef maqsura variants and ignores diacritics/tatweel; tag titles and aliases are searchable; tag rename triggers resync.
- [ ] Every public page has correct metadata, canonical, OG/Twitter tags, and validated JSON-LD graph (Organization/NewsMediaOrganization, WebSite, page type, NewsArticle/subtype, CollectionPage/ItemList, BreadcrumbList); sitemap, news sitemap, and robots work; admin SEO preview/checklist works or documented fallback exists.
- [ ] Images are stored on the local media volume, served through the app/CDN, resized, modern formats, and load fast.
- [ ] Exactly `app`, `postgres`, and `caddy` run via Docker Compose on the VPS with HTTPS through Cloudflare.
- [ ] Nightly backup runs from a host timer; a full restore into a clean environment has been tested and documented.
- [ ] Firewall allows only SSH/HTTP/HTTPS; PostgreSQL is not public; admin login is rate-limited and lockout is verified.
- [ ] k6 load test report and launch checklist are complete.
- [ ] README with plain setup, deploy, update, backup, and restore steps exists and was followed once by someone other than its author (or self-tested from a clean checkout).
