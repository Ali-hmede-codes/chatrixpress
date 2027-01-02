# ChatrixPress backend

Next.js 16 App Router + Payload CMS 3.97 + PostgreSQL 18. The public Arabic RTL site, the `/admin` panel, REST/admin API, scheduled publishing, and the backend feature modules live in this folder.

## Local setup

Prerequisites: Node matching `package.json` engines, npm, and PostgreSQL 18.

```bash
npm install
cp .env.example .env        # then set local DB/secret/media values; never commit .env
npm run migrate             # apply src/migrations to a fresh database
npm run seed                # dev/test only; refuses NODE_ENV=production
npm run dev                 # http://localhost:3000 and /admin
```

`npm run dev` is for changing code: it builds each page at its first visit, so that click takes seconds, and it uses several GB of memory. To use the site or write in the admin, stop it and run `npm run fast` (a production build and server on the same address and database). Run it again after a code change.

The seed creates the local staff accounts, categories, tags, images, articles, pages, contact form, and one pending scheduled-publish job. Seed credentials are for local development only; create real staff accounts in admin on a fresh deployed database.

## Checks

```bash
npm run typecheck
npm test                    # 211 unit tests
npm run build               # must not need database content at build time
npm run test:int            # 34 HTTP tests; needs the app running + seeded DB
```

`npm run test:int` uses `TEST_BASE_URL` (default `http://localhost:3000`), the seeded `admin@chatrixpress.local` / `author.a@chatrixpress.local` accounts, and `SEED_PASSWORD` (default as defined in `src/seed.ts`). It creates one temporary draft and removes it. Never run it against production.

## Backend map

- `src/payload.config.ts` — collections, globals, plugins, admin, jobs auto-run.
- `src/access/` — role and ownership rules; public reads in `src/lib/public.ts` always use `overrideAccess: false`.
- `src/collections/` and `src/globals/` — content model and admin configuration.
- `src/features/` — optional tags, search, trending, contact form, related articles, reading time, share buttons, breaking, tag pages; the `article-video` folder owns the `videos` upload collection and inline video block; `homepage-sections/` owns the six selectable homepage section layouts and shared media primitives; `homepage-top/` owns the homepage top designs (three columns, lead list) and their automatic newest-all-categories selection; `quick-news/` owns the breaking-headline fields, normalizer, and purge hook.
- `src/lib/` — URLs, SEO/schema graph, Cloudflare purge, search/resync, preview, formatting, validation, public author projection, video URL/upload parsing and validation.
- `src/app/(frontend)/` — public pages, sitemaps, robots, contact/search API, and health.
- `src/app/(payload)/` — Payload admin/API routes plus the admin styles: `admin-theme.css` (tokens, buttons, fields), `admin-shell.css`, `admin-lists.css`, `admin-editor.css`.
- `src/components/admin/` — branded admin login/nav/dashboard server components and shared brand strings; registered in `payload.config.ts` and the generated import map.
- `public/admin-icons/` — self-hosted SVG icons used by the admin nav, dashboard cards, quick actions, login fields and upload dropzone via CSS masks.
- `src/app/next/preview/` — staff draft preview entry/exit.
- `src/hooks/` and `src/migrations/` — lifecycle hooks and committed migrations (see `src/migrations/index.ts`; the latest adds header category navigation/category order).

## Important behavior

- **Preview:** `/next/preview` requires `PREVIEW_SECRET` plus an authenticated staff session. Authors can preview only their own article drafts; admins can preview any draft/page. The admin Preview button appears on saved articles/pages.
- **Admin UI (ADR-0020, ADR-0021, ADR-0022, ADR-0023, ADR-0024, ADR-0025, ADR-0030):** Payload is locked to light mode (`admin.theme: 'light'`) and uses self-hosted Noto Sans Arabic. The custom `AdminNav`/`AdminNavClient` sidebar and `AdminHome` dashboard replace the default admin nav/dashboard while Payload keeps auth, forms, and access rules. Authors see only Articles; verified author tokens are redirected from other admin content routes to `/admin/collections/articles` by `src/proxy.ts` (login/logout/account remain available), and media/videos/categories/tags are hidden from author nav while their APIs remain usable from the article form. Field checkboxes are styled as iPhone-style switches. Less-used fields in feature flags, design settings, site settings, and homepage trending are grouped in initially collapsed `collapsible` fields; all data paths stay unchanged. The Media list uses `MediaGallery.tsx`, the taxonomy lists use `TaxonomyGallery.tsx`, Videos uses `VideoGallery.tsx`, Users/Pages use `UserGallery.tsx`/`PageGallery.tsx`, Forms/Form Submissions/Redirects use `RecordGallery.tsx`, and Search Index uses the same component with its reindex action preserved, each with a table toggle and relation-drawer handling. `AdminRowLabels.tsx` gives Header, Footer, Breaking News, and Homepage arrays meaningful Arabic row labels; those arrays start collapsed and Footer has a collapsed extras group. The user edit form keeps optional public-profile fields in a collapsed **الملف العام** group. The article editor adds a live stats UI field and a taller writing surface; public RichText renders alignment/indent classes; the hashtag field shows existing-tag suggestions. Header has automatic categories and position controls, and Categories has an order field. Edit branding copy in `src/components/admin/`, theme tokens and icon mappings in `src/app/(payload)/admin-theme.css`, then run `npm run generate:importmap` if component paths/exports change. Add admin icons as SVGs in `public/admin-icons/`. Access rules remain the security boundary. Admin avatar uses the local default (no Gravatar).
- **Scheduling:** `jobs.autoRun` runs every minute on the default queue. `src/instrumentation.ts` initializes it at server startup. Only one app replica may run jobs. The HTTP `/api/payload-jobs/run` endpoint is admin-only.
- **Search:** `/search` is the reader page. `/api/site-search` is the optional normalized JSON endpoint. `/api/search` is Payload's search collection REST route (do not shadow it with a custom route).
- **Guests:** article reads require `_status: published` and `publishedAt <= now`. Drafts, versions, users, redirects, jobs, and form submissions are not public.
- **Authors:** `/authors` and `/author/{id}/{name-slug}` are public profiles/works (staff with published articles only). The Users REST API stays private; `src/lib/authors.ts` projects only `name`, `jobTitle`, `bio`, and `avatar` through a server-only publicAuthorLookup context. Never render email/session/lock data.
- **Video:** article `videoFile` (local `videos` upload: MP4/WebM/Ogg, 200 MiB, validated signatures) or `videoUrl` (YouTube/Vimeo/direct HTTPS); inline `videoEmbed` blocks accept an uploaded video or the validated URL. Both surfaces use the click-to-play player and privacy-enhanced hosts only.
- **Simplified editor (ADR-0010):** the article form is tabbed (content/advanced/SEO); `author`/`authorName` are hidden and server-set, the legacy manual `relatedArticles` field is hidden/unwritable, related articles are ranked automatically (shared tags + category + recency), and the excerpt is derived from the body when empty. Admin-only flags are hidden from authors with field conditions.
- **Homepage section designs (ADR-0011):** each row in **الصفحة الرئيسية → أقسام التصنيفات** has a `layout` select: `cards` (default) or one of six allowlisted designs (`featureListCards`, `mixedMedia`, `pressPanels`, `videoMosaic`, `documentary`, `podcastCarousel`). New designs own automatic article counts (8/8/6/5/4/5); the count field is shown only for `cards`. `pressPanels` accepts two optional side categories; video designs take chips from child categories and show a non-interactive play badge only for articles with video (article-level or an inline `videoEmbed` block). The card image/title opens the article normally, where the video can be watched. The podcast design is a manual, no-autoplay carousel. Register/labels live in `src/features/homepage-sections/layouts.ts`.
- **Homepage top layout (ADR-0012, ADR-0019):** `homepage.topLayout` defaults to `threeColumns` — the main story with "على مدار الساعة" under it in a wide middle column, and large/small stories in a narrow column on each side, with a preview card on mouse hover (it also shows the reading time when that feature is on). No story repeats; `columns.ts` sizes the side columns to end with the middle one and shortens the list on sites with few articles (about 30 published articles fill it at the default limit of 8). The `tickerStyle` setting applies only to the other two designs. Migration `20261231_234349_home_top_three_columns` moves sites from the old default to it. The `leadListCards` option — main story as the large feature, three secondary "أخبار أخرى" rows, and four cards below, reusing the design-1 primitives. The lead articles are automatic: the newest published articles from all categories, up to 8, with active breaking stories skipped for the main/secondary slots to avoid repeating the ticker highlight; the manual `mainStory`/`secondaryStories` fields were removed. The `classic` option keeps the old main hero + "على مدار الساعة" ticker rail + "أخبار أخرى" strip. The animated top bar remains in all three (now moving left-to-right). Code lives in `src/features/homepage-top/`.
- **Article panel (ADR-0040):** article links open over the current page through the `app/(frontend)/@panel/(.)article` route and `src/features/article-panel/`. Direct visits get the full page.
- **Article page:** one centred reading column with a topics bar, reading progress line, suggested articles inside long texts (`related-articles/lib/suggest.ts`) and copy-link buttons on headings. Details: `docs/06-frontend-blueprint.md` 4.3.
- **Homepage loading effect:** `src/lib/loading-effect.ts` is an inline script. From 700px up, picture boxes shimmer until the picture arrives, and titles are shown as bars (`data-opening` on `<html>`) until the main picture is there: at most 1.5 s after the page text is complete, and never more than 4 s. Phones and readers who prefer less motion never get the title bars. Without JavaScript all text and pictures show normally. If the spacing of the three columns changes, update the heights in `homepage-top/columns.ts`.
- **Manual breaking headlines (ADR-0013, ADR-0014):** the single **الأخبار العاجلة** admin page (`breaking-news`) holds ordered short rows with optional safe links; no article is needed. The same rows appear in the animated top bar and the "على مدار الساعة" rail beside the top block on desktop (five rows; stacked below at ≤1100px; classic keeps its left rail). Rows respect the `breaking` flag and `homepage.showBreaking`. The separate ticker page was merged away by migration `20261219_173441_merge_ticker_into_breaking_news`.
- **Hashtags:** the article tags field is a custom chip/text input with an existing-tag suggestion dropdown backed by `GET/POST /api/hashtags`; signed-in staff resolve a normalized key or alias before creating a new tag through normal hooks, max 10 per article. Tag metadata remains admin-managed.
- **Header categories (ADR-0025):** `Header.showCategories` and `Header.categoriesPosition` merge automatic top-level categories (max 8, remainder in **المزيد**) with manual links; `Categories.navOrder` orders roots and children. Desktop uses hover/focus dropdowns, mobile uses nested accordions, and manual category-path duplicates are hidden while automatic categories are on.
- **Arabic URLs:** Next 16 passes dynamic route params percent-encoded; decode each segment once before lookup/canonical comparison. Do not remove `decodeRouteSegment` calls.
- **Draft-only authors:** author writes are forced to draft versions by `authorDraftOnlyGuard`; publishing/reassignment/admin fields are server-denied.
- **Duplicate:** Payload's built-in duplicate creates a draft; field hooks reset publication/editorial/SEO fields and suffix the title.
- **Editor:** the Lexical editor has a fixed formatting toolbar (`FixedToolbarFeature`) plus the `/` command menu. Its default features include headings, lists, links and Payload's Upload feature, so editors can insert any number of images from the media library inside the article body. Images render as figures with the media alt/caption; the integration suite covers a two-image article.
- **SEO automation:** article SEO `meta.title`, `meta.description`, `meta.keywords` and `meta.image` are auto-filled on save from title, excerpt, tag titles and cover image, then kept in sync until an editor replaces a value. Clearing a field returns it to automatic. The `meta.keywords` field is an owner-requested `<meta name="keywords">` override (major search engines ignore it); JSON-LD/OG/news sitemap keywords still use managed tags. Authors can edit these SEO fields on their own drafts.
- **Health:** `/api/health` runs a cheap PostgreSQL check and returns 200/503 with no-store.

## Still open

See [`docs/23-implementation-review.md`](../docs/23-implementation-review.md) and [`docs/17-checklists.md`](../docs/17-checklists.md). Docker/Compose/Caddy, `setup.sh`, `update.sh`, and first-admin bootstrap are now present; off-site restic backups/timer, Cloudflare configuration, browser e2e, load, restore drill, and some automated permission/search/tag coverage are not complete. The package manager is now aligned to npm and `package-lock.json`.
