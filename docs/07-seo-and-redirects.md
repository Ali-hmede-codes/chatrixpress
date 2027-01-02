# 07 - SEO, URLs, structured data, and redirects

**Status:** Decided. URL path shape from [ADR-0005](adr/0005-arabic-article-url-path.md); managed tags/tag hubs from [ADR-0007](adr/0007-managed-hashtags-and-tag-hub.md); editorial trending from [ADR-0008](adr/0008-curated-design-and-editorial-trending.md); public author pages from [ADR-0009](adr/0009-public-author-pages-and-article-video.md); automatic SEO pipeline and schema graph in [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md).
**Verify at build:** Google Search Central guidelines (Article, Breadcrumb, News sitemap, CollectionPage/ItemList, Organization/NewsMediaOrganization), Next.js Metadata API and route-handler/`robots.ts` behavior, Cloudflare cache handling for 3xx/XML/Arabic-encoded paths, current Google News sitemap limits, Payload SEO plugin field shapes.
**Related:** [`04-data-model.md`](04-data-model.md), [`06-frontend-blueprint.md`](06-frontend-blueprint.md), [`09-caching-and-performance.md`](09-caching-and-performance.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md).

## 1. URL map (canonical)

Base URL comes from `NEXT_PUBLIC_SERVER_URL` (production `https://<domain>`, no trailing slash). All canonical URLs are absolute. Arabic slugs are preserved in Arabic (never transliterated) and each path segment is percent-encoded with `encodeURIComponent` on the wire.

| Entity | Canonical path | Notes |
| --- | --- | --- |
| Home | `/` | |
| Article | `/article/{id}/{slug}` | ID is the stable numeric key; slug is Arabic-first Unicode and informative only; wrong/missing/old slug 308s to canonical |
| Short article link | `/{id}` | 308 to the canonical article; used by the share buttons and webhooks. Never in the sitemap or canonical tags. A page slug cannot be only a number |
| Authors directory | `/authors` | Staff with ≥1 published article; `noindex, follow` when empty, excluded from sitemap then |
| Author profile | `/author/{id}/{name-slug}` | ID is stable; slug derives from the current display name and 308s when changed/missing/wrong; profile fields are admin-managed public fields (no email) |
| Author works pagination | `/author/{id}/{name-slug}/page/{n}` | `n >= 2`; page 1 never uses `/page/1` |
| Category (page 1) | `/category/{path}` | `path` is root-to-node slug segments, e.g. `/category/أخبار/سياسة` |
| Category pagination | `/category/{path}/page/{n}` | `n >= 2`; page 1 never uses `/page/1` |
| Tag hub (page 1) | `/tag/{slug}` | Only when `tags` + `tagPages` flags on; indexability gate (description + 3+ published articles) |
| Tag hub pagination | `/tag/{slug}/page/{n}` | `n >= 2`; inherits page-1 indexability |
| Search | `/search?q=...&page=N` | `noindex, follow`; disallowed in robots; feature `search` |
| Trending | `/trending` and `/trending/page/{n}` | Only when `trending` + `trendingPage` flags on; manual and automatic list; `noindex, follow` when empty |
| Stories | `/stories` and `/stories/page/{n}` | Only when the `stories` flag is on; a story has no page of its own |
| Static page | `/{slug}` | `about`, `contact`, `privacy-policy`, or Arabic slug; reserved top-level slugs excluded |
| Sitemap | `/sitemap.xml` | |
| News sitemap | `/news-sitemap.xml` | |
| Robots | `/robots.txt` | |
| Admin | `/admin` | Not indexed, not cached at edge |
| API | `/api/*` | Not indexed except public media files allowed in robots |

Rules:

- No trailing slashes (`trailingSlash: false`). A request with a trailing slash should redirect to the non-slash canonical (Next default behavior; verify behind Cloudflare).
- URLs use Western digits, lowercase Latin where Latin is used, and Arabic letters as written. Slugs contain only Unicode letters/numbers and `-`; no spaces, `.`, `/`, `?`, `#`, `%`, quotes, or control characters. Each segment is `encodeURIComponent`-encoded in canonicals, `og:url`, JSON-LD, sitemap `<loc>`, internal links, preview paths, and purge targets — byte-identical strings.
- Query strings (UTM, etc.) never change canonical; canonical strips them. `search` is the exception (not indexed anyway).
- **Article slug generation:** `slugifyArabic()` in `src/lib/arabic.ts`: keep Arabic letters as written (do not convert `ة`/`ه`, `أ`/`ا`, `ى`/`ي` — those are search-only normalizations); remove diacritics, tatweel, zero-width/bidi controls; convert Arabic-Indic digits to Western; lowercase Latin; replace whitespace/punctuation with `-`; collapse/trim hyphens; max 100 characters; empty result fallback `news`. Auto-generated on create if empty; editable by staff with article edit access; article slugs need not be unique because the ID disambiguates.
- Category, tag, and page slugs use the same Arabic-first generator. Slugs are unique per collection for categories/pages/tags; `page` is reserved for category and tag path segments; reserved top-level page slugs are in the data model (`article`, `articles`, `tag`, `tags`, `category`, `trending`, `search`, etc.). Legacy `/articles/...` is not a public route (ADR-0005).
- URL builders live in `src/lib/urls.ts`: `articlePath({id, slug})`, `authorBasePath(id)`, `authorPath({id, name})`, `authorPagePath(author, n)`, `categoryPath(category)`, `categoryPagePath(category, n)`, `tagPath(slug)`, `tagPagePath(slug, n)`, `trendingPath(n?)`, `pagePath(page)`, `absoluteUrl(path)`. Never hand-concatenate canonical URLs in components. `authors` and `author` are reserved top-level paths.
- Route param decoding: Next.js **16.5.3 passes dynamic route params percent-encoded** for non-ASCII values (verified locally with Arabic slugs/categories/tags). Decode each segment once (`decodeRouteSegment`) before lookup or redirect lookup, never twice; handle malformed percent-encoding without a 500 (treat as redirect lookup→404). Compare the requested path with the canonical **encoded** path when deciding whether an article URL redirects.

### 1.1 Article URL stability

`/article/12345/قديم-العنوان` after a title/slug change must resolve by ID (route file `app/(frontend)/article/[id]/[[...slug]]/page.tsx`):

1. `id` must match `^[0-9]+$` and have a non-zero base-10 value. Leading zeros are accepted for lookup and then redirect to the canonical id; a non-numeric/malformed `id` is not an article: check Redirects plugin rows, then 404.
2. Load the article by numeric ID with public access (`_status = 'published'` required; `overrideAccess: false`).
3. If missing/unpublished, do not reveal whether a draft exists; check redirects, then 404.
4. If published and the requested path is not byte-identical to the canonical encoded `/article/{id}/{currentEncodedSlug}` — missing slug (`/article/123`), wrong/old slug, extra path segments, or non-canonical ID spelling such as leading zeros — respond with a permanent redirect to that canonical path. Use Next `permanentRedirect` (HTTP 308). Search engines treat 308 as permanent, like 301. Only the exact canonical path renders 200.
5. Never redirect a draft/unpublished article to a public live URL; return 404 unless an explicit redirect row exists.
6. On slug change while published, purge **both** old and new article URLs from Cloudflare. Pending author draft slug changes do not affect the live URL until admin publish.

### 1.2 Redirects for pages, categories, tags, and arbitrary paths

- Managed in admin via Payload Redirects plugin (`from`, `to`, `type`).
- Resolution happens only after no real route/article/category/tag/page matched. **Order matters:** a real entity at the current canonical path always wins. Recommended order for `[...slug]`: (1) published page at current slug → render; (2) redirect row by `from` → redirect; (3) `notFound()`. For category and tag routes, if the path does not match a live category/tag, check redirects before 404. For article routes, after ID parse fails or the article is missing/unpublished, check redirects before 404 (edge case explicit old URL).
- Tags have no numeric ID, so an admin tag slug change does not auto-redirect: the admin must add a Redirects row old `/tag/...` → new `/tag/...` at the same time as the change (runbook). Tag create/update calls `purgeEverything()`, so the old cached path is cleared. Pages/categories likewise rely on admin-created redirect rows (auto-redirect hook is a Should item; test no loops and purge runs).
- HTTP status mapping: Redirects plugin `type` 301 → `permanentRedirect` (HTTP 308), 302 → `redirect` (HTTP 307). These preserve permanence semantics and are real HTTP redirects. If the owner requires literal 301/302 status codes, that needs a dedicated resolver in `proxy.ts`/route handler with tests; do not fake it with a 200 page. Record any change.
- Resolver reads one matching redirect, validates target, and does not follow chains on the server (one hop, max 1). Loops/self-redirects rejected on save. External targets allowed only `https://` and never with embedded credentials; prefer same-origin. From paths must start `/` and not target reserved/unsafe prefixes (`/admin`, `/api`, `/next`, `/_next`). The redirects collection stays admin-only at REST; the resolver uses a server-only Local API helper with `overrideAccess: false` and a context flag permitted by the read access function (details in [`04-data-model.md`](04-data-model.md) section 10.1). Never use `overrideAccess: true` for it.
- Redirect rows do not override a live article's canonical ID+slug redirect (the article route handles that first).
- Redirect responses may be cached by Cloudflare according to cache rules; on redirect change, purge the old/new `from` URL. Fallback TTL 300 seconds.
- Optional imported legacy URLs (`/articles/...`) are added as explicit redirect rows to their `/article/{id}/{slug}` equivalents; there is no built-in `/articles/...` route.

### 1.3 Author URL stability

- Canonical `/author/{id}/{name-slug}`; the slug is derived from the author's current public name. The numeric id keeps the record unambiguous when names collide or change.
- Missing slug (`/author/2`), wrong/old slug, extra segments, or leading-zero id → 308 to the canonical encoded author path (and optional `/page/{n}`). Only `/authors` and canonical author paths render 200.
- Non-writing/non-staff user ids, malformed ids, pages beyond the author's works, and page 1 `/page/1` follow the same redirect/404 discipline as articles/categories; no private account data is exposed.
- A rename changes the canonical slug; old author URLs redirect by id. Profile changes purge the old and new author URLs plus the directory, homepage, sitemap, and authored article pages.

## 2. Metadata

Use Next's Metadata API from server components. `getEffectiveSeo(doc, context)` computes effective values and `buildMetadata(seo)` returns Next `Metadata` ([`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md)). No `next-seo` or extra library. Article SEO fields (`meta.title`, `meta.description`, `meta.image`, `meta.keywords`) are auto-filled from article content on save, kept in sync while untouched, and freely editable; cleared fields return to automatic fallback. Page fields remain optional overrides with automatic fallbacks.

### 2.1 Every public page

| Tag | Source / rule |
| --- | --- |
| `<title>` | Effective title: `meta.title` override → content title/category/tag/page/trending title → site name; template `%s \| {siteName}` for non-home where it fits; home uses a sensible full title. Guidance ~60-65 chars; do not cut mid-word. |
| `<meta name="description">` | Effective description: `meta.description` override → excerpt/category/tag description/first page content text → site description; truncated at word boundary ~160 chars. |
| `<link rel="canonical">` | `alternates.canonical` absolute canonical URL from the URL map; query strings stripped; self-canonical page N for paginated listings. |
| Open Graph | `og:title`, `og:description`, `og:url` (canonical encoded absolute), `og:site_name`, `og:type` (`website` or `article`), `og:image` absolute, `og:image:width/height` when known, `og:image:alt`. |
| Article OG extras | `article:published_time`, `article:modified_time`, `article:section` (primary category title), `article:tag` per managed tag title (no `#`). |
| Twitter | `twitter:card` = `summary_large_image`, `twitter:title`, `twitter:description`, `twitter:image`, `twitter:image:alt`. |
| `robots` | `index, follow` for normal public pages; `noindex, follow` for search, thin/empty tag hubs, and empty `/trending`; `noindex` for 404/500 and preview/draft responses. |
| `metadataBase` | Set in root layout to `new URL(NEXT_PUBLIC_SERVER_URL)`. |
| `og:locale` | Optional; set `SITE_OG_LOCALE` (e.g. `ar_IQ`, `ar_SA`) only if owner confirms. Omit when unset. |
| `alternates.languages` / hreflang | Not used; single Arabic site. |
| `keywords` meta tag | Emitted from `meta.keywords` (owner request; auto-filled from tags when empty, editable). Major search engines ignore it; JSON-LD, `article:tag`, and news sitemap still use managed tag titles. |

### 2.2 Image selection for metadata

Priority for share image:

1. `meta.image` from SEO plugin (if set),
2. article `coverImage` using the `og` size (1200x630) or original if missing,
3. page's first media block image,
4. `site-settings.defaultOgImage`,
5. no image (do not reference a broken URL). Owner should supply a default 1200x630 image before launch.

Always convert to an absolute URL with `absoluteMediaUrl()` (root-relative media URLs are normalized for `next/image`; metadata requires absolute) and include width/height when the media doc has them (use 1200x630 for `og`). Alt uses media `alt`/`caption` fallback. Twitter image uses the same.

### 2.3 Titles and descriptions by page

| Page | Title | Description |
| --- | --- | --- |
| Home | `{siteName} - {short tagline}` or `siteName` + site description | `siteDescription` |
| Article | SEO `meta.title` or article title (append site name only if fits) | SEO `meta.description` or excerpt |
| Category | `{category.title} - {siteName}` | `meta.description`/description or category description or auto Arabic fallback sentence |
| Category page N | `{category.title} - صفحة {N} - {siteName}` | Category description/auto fallback |
| Tag hub | `{tag.title} - {siteName}`; page N adds `- صفحة {N}` | `tag.description` or auto Arabic sentence about `{tag.title}` |
| Trending | `رائج الآن - {siteName}`; page N adds `- صفحة {N}` | Fixed Arabic sentence (`TRENDING_INTRO`) |
| Search | `البحث - {siteName}` | `نتائج البحث في {siteName}`; robots noindex, follow |
| Static page | SEO title or `{page.title} - {siteName}` | SEO description or first ~160 chars of content |
| 404 | `الصفحة غير موجودة - {siteName}` | Arabic 404 message; noindex |

### 2.4 SEO plugin usage

- `@payloadcms/plugin-seo` on `articles` and `pages` only; collection slug targets accordingly. Categories and tags use automatic values from their title/description fields (no SEO override fields in v1).
- Fields: `meta.title`, `meta.description`, `meta.image`, `meta.keywords` with Arabic labels/help. On articles the first three are auto-filled from title/excerpt/cover; keywords come from tag titles. All remain editable; clearing one returns it to automatic on the next save. Empty/legacy fields must never break metadata.
- Character limits: title ~60, description ~160 (guidance, not hard failure; allow up to 70/200).
- Use `uploadsCollection: 'media'` and tabbed UI if template supports it; verify config keys at build.
- The article SEO section also shows the plugin overview/preview; the richer effective preview/checklist component is still the documented fallback (doc 21 section 4).

### 2.5 Favicons, app icons, and install manifest

- The shipped default icon set lives in `backend/public/`: `favicon.ico` (16/32/48 px frames), `favicon.svg`, 16/32/48/192/512 px PNGs, `apple-touch-icon.png` (180 px), and a maskable 512 px PNG for Android/PWA. The preview is [`assets/favicon-2026-12-23/favicon-preview.png`](assets/favicon-2026-12-23/favicon-preview.png). The mark is the standalone hamza-alef from the uploaded أثر LINE logo, white on its brand red (`#A30000`); the single glyph is deliberate so it stays legible at 16 px.
- **Admin manual override:** an admin can upload a custom icon without touching code. In `/admin`, open **الوسائط**, upload a square PNG (512×512 recommended, minimum 192×192) with the required alt text, then open **إعدادات الموقع** and choose it in **أيقونة المتصفح (Favicon)** and save. The server rejects non-PNG, non-square, or under-192 px picks. Leaving the field empty keeps the shipped default set. Saving Site Settings already purges the CDN.
- `backend/src/lib/site-icons.ts` resolves the selected upload (or the default) for metadata and manifest paths. The public root layout's `generateMetadata()` and the admin `generateAdminPageMetadata()` both call it, so every public route and every `/admin` view (including login) follows the same selection. Payload's `admin.meta.icons` keeps the shipped defaults for admin metadata before the request-level override. Every fixed icon path (`/favicon.ico`, `/favicon-48x48.png`, `/icon-192x192.png`, …) is rewritten in `next.config.ts` (`beforeFiles`) to `app/site-icon/[file]/route.ts`, which resizes the uploaded PNG to that file, or returns the default from `public/` when nothing is chosen. Google and browsers request `/favicon.ico` directly, so it must never keep the default after an upload. Page links carry `?v=<media id>-<file size>`, which changes only when the icon does. Do not add per-page icon links; Next inherits the root metadata.
- `backend/src/app/manifest.ts` serves `/manifest.webmanifest` dynamically with the current `site-settings.siteName` / description and design background colour. It lists the 192/512 `any` icons, made from the upload when set; the 512 `maskable` icon is listed only with the default set. No service worker or offline mode is implied by this manifest.

## 3. robots.txt

Implement `app/robots.ts` returning rules:

```txt
User-Agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Allow: /api/media/file/
Disallow: /search
Disallow: /next/
Sitemap: https://<domain>/sitemap.xml
Sitemap: https://<domain>/news-sitemap.xml
```

- **Why the media exception:** local media is served by Payload at `/api/media/file/{filename}`. Without `Allow: /api/media/file/`, Googlebot would be blocked from fetching article/OG images, which hurts image indexing and structured-data validation. Search engines use longest-match precedence, so the specific Allow overrides the broader Disallow. Verify with Google Search Console robots tester after launch.
- Everything else under `/api/` (REST collections, auth, jobs, forms, GraphQL) stays blocked from crawling. Robots is not access control; server access control still protects data.
- `/admin` blocked; `/next/` preview routes blocked.
- Do not block `/tag/`, `/trending`, `/_next/static`, or `/_next/image`: Google needs CSS/JS/image optimizer assets to render pages. When a feature flag disables a route it returns 404; robots rules need not change (a 404 is fine; add Disallow only for permanent removals).
- Sitemaps listed with absolute production URLs. `robots.ts` is built from `NEXT_PUBLIC_SERVER_URL`; changing domain requires rebuild. With this project's two root layouts, the metadata file **must live at `src/app/robots.ts`**; placing it inside `src/app/(frontend)/` caused Next 16.5.3 to omit `/robots.txt` (returned 404) and it was moved on 19 Dec 2026.
- Add `X-Robots-Tag: noindex, nofollow` for `/admin*` and non-media `/api/*` at Caddy/proxy as defense in depth (verify it does not interfere with media file responses; apply only to matched paths).

## 4. XML sitemaps

Because the origin is dynamic and cached at Cloudflare, implement sitemaps as **route handlers** so they can set explicit public cache headers: `app/sitemap.xml/route.ts` and `app/news-sitemap.xml/route.ts`, with no `next-sitemap` dependency. Do not ship `app/sitemap.ts` as well. Sitemap providers are registered through the feature registry slots ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)); disabled modules contribute nothing.

### 4.1 `/sitemap.xml`

- Cached publicly: `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=60`; `Content-Type: application/xml; charset=utf-8`; status 200.
- Query published-only content using Payload Local API (`overrideAccess: false`):
  - Home `/` (lastmod optional; omit if no meaningful value).
  - Every published article: `/article/{id}/{encodedSlug}`, `lastmod` = main doc `updatedAt`.
  - `/authors` and every staff author with at least one published article: canonical `authorPath(author)`; author directory is omitted when there are no public authors.
  - Every category: `/category/{encodedPath}`, `lastmod` = category `updatedAt` (or omit if noisy).
  - Every published page: `/{encodedSlug}`, `lastmod` = `updatedAt`.
  - Every **indexable** tag (when `tags` + `tagPages` flags on): `isTagPageIndexable(tag, publishedCount)` = non-empty `description` AND published count >= 3; URL `/tag/{encodedSlug}`, `lastmod` = tag `updatedAt` or omit. Thin/empty tags are excluded.
  - `/trending` when `trending` + `trendingPage` flags on and the page has at least 1 item (manual or automatic); `lastmod` = newest item `updatedAt` or omit.
- Do not include drafts, admin, API, search, preview, pagination pages (including `/tag/.../page/N` and `/trending/page/N`), disabled-module routes, redirects, or noindex tag hubs/empty trending.
- `changefreq` and `priority` are optional and ignored by Google; omit or keep minimal. Prefer no misleading hints.
- Limits per sitemap: 50,000 URLs and 50 MB uncompressed. If approaching, split with a sitemap index (`generateSitemaps` or a custom index). Record the threshold in monitoring; v1 should stay far below.
- XML: `<?xml version="1.0" encoding="UTF-8"?>`, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`, proper XML escaping for `&`, `<`, `>`, quotes; URLs percent-encoded. Build every URL through `lib/urls.ts`.
- Cloudflare caches it (Cache Rule includes `/sitemap.xml` and `/news-sitemap.xml` as eligible public XML); content purge and 300s TTL keep it fresh.
- On publish/unpublish/delete/article update/category/page changes/author profile changes/tag metadata changes/indexability changes/trending changes/homepage pins, purge both sitemap URLs via hooks (tag metadata/design/flags use `purgeEverything()`, which includes both sitemaps).

### 4.2 `/news-sitemap.xml` (Google News)

Current Google News sitemap rules (checked 18 Dec 2026; re-verify before launch):

- Separate news sitemap is allowed and recommended for tracking. Maximum 1,000 `<url>` entries per news sitemap; only articles published in the **last 2 days** (48 hours). Omit older URLs entirely (do not include them without news metadata). An empty `<urlset>` is valid when nothing is recent.
- Required namespaces and fields:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
  <url>
    <loc>https://example.com/article/1234/%D8%B9%D9%86%D9%88%D8%A7%D9%86-%D8%A7%D9%84%D8%AE%D8%A8%D8%B1</loc>
    <news:news>
      <news:publication>
        <news:name>Site Name</news:name>
        <news:language>ar</news:language>
      </news:publication>
      <news:publication_date>2026-12-18T10:15:00.000Z</news:publication_date>
      <news:title>Arabic headline</news:title>
      <news:keywords>الوسم الأول, الوسم الثاني</news:keywords>
    </news:news>
  </url>
  ...
</urlset>
```

- `news:name` = `site-settings.siteName` (XML-escaped); `news:language` = `ar` (two-letter ISO 639; verify Google's accepted values); `news:publication_date` = W3C/ISO 8601 (`publishedAt.toISOString()`, UTC `Z` is valid; be consistent with JSON-LD/OG); `news:title` = article title.
- Optional `news:keywords`: comma-separated managed tag titles (plain, no `#`), omitted when the article has no tags. Optional `news:genres` not needed (Google News no longer relies on it). Omit other optional fields unless useful.
- Query: `_status = published`, `publishedAt >= now - 48h`, `publishedAt <= now`, sorted newest first, limit 1000. Only published, not scheduled/drafts.
- Cache headers as sitemap; purge on publish/unpublish/delete and tag changes (`purgeEverything`). 48-hour window means the document changes with time even without publishes; the 300s edge TTL + origin query `now` handles expiry.
- When no article is newer than 48 hours the news sitemap lists the homepage without news metadata, because Search Console rejects a sitemap without any `<url>`.
- `bash check-google.sh [domain]` shows what Googlebot receives for robots.txt and both sitemaps on the live site; `update.sh` runs it after every deploy.
- Register both sitemaps in Google Search Console and (if eligible/needed) Google Publisher Center. Structured data and sitemaps do not guarantee Google News/Discover inclusion.
- Escape XML. Arabic titles and URLs must be valid UTF-8; `loc` values URL-encoded via `lib/urls.ts`.

## 5. Structured data (JSON-LD)

The full press schema graph is specified in [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md). This section records the binding rules:

- Build typed graph nodes in `src/lib/seo/schema.ts`. Each public page renders **one** `<script type="application/ld+json">` with `{"@context":"https://schema.org","@graph":[...]}` via `<JsonLd />`; never render duplicate Organization blocks from root layout and pages. Admin/preview/search/404 pages render no JSON-LD.
- Site-wide nodes: `NewsMediaOrganization` (`#organization`, with logo only when configured, optional policy URLs/contactPoint) and `WebSite` (`#website`, `inLanguage: "ar"`, SearchAction only when `search` flag is on). Verify publisher referencing/inline fallback in Rich Results Test.
- Page nodes: `WebPage` on home, `AboutPage`/`ContactPage` on matching static pages, `CollectionPage` + `ItemList` on category/tag/trending/authors listings (current page items only, matching visible cards; omit `ItemList` when empty), `ProfilePage` + `Person` + works `ItemList` on author pages, `BreadcrumbList` wherever a visible breadcrumb exists (article, category, tag, trending, static pages, author pages; not home), and `NewsArticle` (`news`/`interview`) or `AnalysisNewsArticle`/`OpinionNewsArticle` (`analysis`/`opinion`) on articles with fallback to `NewsArticle` if Rich Results rejects a subtype. `CollectionPage`/`ItemList` are rendered on thin/noindex tag pages too when items exist; noindex is a robots directive, not a schema switch.
- Article fields: `headline` = real title; `description` = effective description; `image` = real absolute media variants (`ImageObject` with width/height/caption where available, at least `og`/original); `datePublished` = `publishedAt` ISO; `dateModified` = main doc `updatedAt` ISO (not draft save time); `author` = `Person` with `authorName` and, when a public author page exists, the absolute `url` (never email); `publisher` = organization node/ref; `articleSection` = primary category title; `keywords` = managed tag titles joined with `, ` (no `#`, omitted if none); `inLanguage: "ar"`; `isAccessibleForFree: true`. Video fields are not converted into fake `VideoObject` metadata unless the owner provides verified video schema data later.
- Canonical/URLs in JSON-LD use the identical encoded absolute `/article/{id}/{slug}`, `/category/...`, `/tag/...`, `/trending`, `/{slug}` builders as metadata and sitemaps.
- **Never** output fake `aggregateRating`, `review`, `citation`, `interactionStatistic` (no view/like counts), hidden FAQ, or invented dates/authors. The owner-requested `<meta name="keywords">` is allowed; everything else keyword-related (JSON-LD, `article:tag`, news sitemap) uses managed tags.
- Escaping: serialize JSON then escape `<` → `\u003c`, `>` → `\u003e`, `&` → `\u0026`, U+2028 → `\u2028`, U+2029 → `\u2029` before placing inside `<script type="application/ld+json">`. Never use `dangerouslySetInnerHTML` for anything else.
- Validate representative pages (home, article of each type, category, indexable tag, thin tag, trending, static page) with Schema Markup Validator and Google Rich Results Test before launch; record results in the launch report. Unit/e2e tests parse rendered JSON-LD and assert node types, encoded absolute URLs, ISO dates, no `<` inside script text, and absence of engagement fields.

## 6. Canonical, indexing, and status-code rules

| Case | Response |
| --- | --- |
| Published article canonical `/article/{id}/{encodedSlug}` | 200, self-canonical |
| Published article missing slug, wrong/old slug, extra segments, or leading-zero ID | 308 permanent redirect to exact canonical `/article/{id}/{currentEncodedSlug}` |
| Non-numeric/malformed article ID or malformed percent-encoding | Redirect row check, then 404 (never 500) |
| Legacy `/articles/...` | No public route; redirect row if added, else 404 |
| Draft/unpublished article (anonymous) | 404 (after redirect check); never reveal draft existence via redirect |
| Flagged route disabled (`tagPages` off, `tags` off, `trending` off, `trendingPage` off, `search` off, `contactForm` submission off) | 404 for disabled public route; contact form submission rejected by server gate |
| Existing page/category at canonical | 200, self-canonical |
| Category or tag `/page/1` | 308 or 404 to page 1 canonical; never canonical `/page/1` |
| Tag hub qualifying (description + >=3 published articles) | 200, `index, follow`, self-canonical, in sitemap |
| Tag hub thin/empty (no description or <3 published articles) | 200, `noindex, follow`, self-canonical, excluded from sitemap; valid page schema |
| Tag old slug | 308/307 if admin added redirect row, else 404 (after redirect check); cache cleared by tag update purge |
| Trending with ≥1 item | 200, `index, follow`, in sitemap |
| Trending with 0 items | 200 empty state, `noindex, follow`, excluded from sitemap |
| Category pagination page N | 200, self-canonical, `index, follow` (default) |
| Old page/category path with redirect row | 308 (301 type) or 307 (302 type) to target |
| Unknown path | 404 Arabic page (plus redirect check first) |
| Search with query | 200, `noindex, follow`, disallowed in robots, no cache |
| Invalid category/tag/trending page number | 404; invalid search page → page 1 (or 404; default page 1 with canonical search URL) |
| `/admin*` | login/admin, `noindex, nofollow`, not cached |
| Non-media `/api/*` | API response, `X-Robots-Tag: noindex, nofollow`, not cached |
| Media file | 200, allowed in robots, long cache |
| Server error | 500, not cached, Arabic error boundary |
| Uppercase/alternate encoding of an otherwise valid path | Resolve if it decodes to valid content; canonical/redirect target always uses standard `encodeURIComponent` encoding |

Do not serve soft 404s (200 with "not found" content). Use proper `notFound()`. Unknown/non-canonical article variants redirect only for a strictly numeric, existing published article; never 308 a wrong path to a draft.

## 7. Implementation checklist

- [ ] `src/lib/urls.ts` centralizes canonical URL building and `encodeURIComponent` per segment; unit tests cover Arabic slugs, extra segments, non-numeric IDs, leading zeros, malformed encodings, double-slash prevention.
- [ ] `slugifyArabic()` shared by articles, categories, tags, pages; tests prove Arabic preserved (no transliteration, no `ة`→`ه` etc.), diacritics/tatweel/bidi removed, Arabic-Indic digits → Western, Latin lowercased, fallback `news`, max 100.
- [ ] Root layout sets `metadataBase` and default metadata; `buildMetadata()` covers home, article, category (+N), tag (+N), trending (+N), static page, search, 404, preview.
- [ ] Article `generateMetadata` uses effective SEO fallbacks and canonical `/article/{id}/{encodedSlug}`.
- [ ] Author directory/profile metadata uses the account/profile projection, canonical author URLs, and `ProfilePage`/`Person` JSON-LD; author pages appear in the sitemap and are absent when empty.
- [ ] Category/tag/trending metadata incl. pagination titles and robots rules (thin tag noindex, empty trending noindex).
- [ ] Search `noindex, follow`; preview/draft `noindex, nofollow`, `no-store`.
- [ ] `/sitemap.xml` and `/news-sitemap.xml` route handlers with new article URLs, indexable tags only, enabled trending only, correct XML, cache headers, purge hooks.
- [ ] `robots.ts` with media Allow, no blocking of `/tag/` or `/trending`, sitemap URLs; verify precedence in Search Console.
- [ ] One `@graph` JSON-LD per public page from doc 21; e2e tests parse and assert; no engagement fields; Rich Results/Schema Validator results recorded.
- [ ] Article old-slug/missing-slug/leading-zero 308 tests behind Cloudflare; page/category/tag redirect tests; loop validation tests.
- [ ] Noindex header for admin/API non-media at Caddy/proxy; noindex meta for search/thin tags/empty trending.
- [ ] Google Search Console property verified; sitemaps submitted; robots tester checked; owner informed inclusion is not guaranteed.
- [ ] Flag toggles purge everything and disabled routes return 404; sitemap/schema omit disabled modules.

## 8. Sources to re-check

- Google Search Central: News sitemap, Article structured data (`NewsArticle`, `AnalysisNewsArticle`, `OpinionNewsArticle`), Breadcrumb, CollectionPage/ItemList/carousel, Organization/NewsMediaOrganization/WebSite, robots.txt introduction, sitemap protocol, Search Console verification.
- Schema.org: NewsArticle subtypes, NewsMediaOrganization, WebSite, SearchAction, CollectionPage, ItemList, BreadcrumbList, ImageObject, AboutPage, ContactPage.
- Next.js: Metadata API, `generateMetadata`, `metadataBase`, `robots.ts`, sitemap route conventions, `permanentRedirect`, `notFound`, dynamic param decoding.
- Payload SEO, Redirects, Nested Docs plugins; custom admin components in 3.97.
- Cloudflare cache behavior for 3xx, XML responses, and Arabic percent-encoded paths; in particular, confirm `Location` from 308 preserves encoded Arabic slug and old-slug 200s are purged.
