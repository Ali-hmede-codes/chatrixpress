# 21 - SEO automation and schema graph

**Status:** Decided. Extends [`07-seo-and-redirects.md`](07-seo-and-redirects.md) with the automatic SEO pipeline and the full press schema graph.
**Goal:** every public page gets complete, correct, consistent metadata and JSON-LD automatically from content and site settings, with manual overrides only where useful. No external SEO service, no AI API, no fake structured data.
**Verify at build:** Google Search Central structured data guidelines and Rich Results Test, Schema.org vocabulary, Next.js Metadata API behavior, Payload SEO plugin field shapes/custom components. Official docs win for technical facts; changing a **Decided** behavior needs an ADR update.
**Related:** [`04-data-model.md`](04-data-model.md), [`07-seo-and-redirects.md`](07-seo-and-redirects.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md).

## 1. Principles

1. **One source of truth:** `src/lib/seo/` computes effective values and graph nodes; components never hand-build titles, descriptions, canonical URLs, or JSON-LD.
2. **Auto by default, override by exception:** SEO fields are optional overrides; empty fields fall back automatically (table in section 2). No duplicated stored auto text that can go stale.
3. **Deterministic:** auto text is generated from real title/excerpt/category/tags/site settings, not machine-written. Do not invent facts, dates, authors, ratings, or citations.
4. **Truthful schema:** only mark up visible, real content; no fake `aggregateRating`, `review`, `interactionStatistic` (no views/likes), `citation`, or hidden FAQ. Author `Person` may link to the real public author profile page (ADR-0009); never email or private account data.
5. **RTL/Arabic:** all generated text is Arabic; numbers Western; dates ISO in structured data with Gregorian display; `inLanguage: "ar"`; Arabic URLs percent-encoded consistently.
6. **Meta keywords (owner request, 19 Dec 2026):** major search engines ignore the `keywords` meta tag, but the owner asked for an editable meta-keywords field per article. Articles emit `<meta name="keywords">` from `meta.keywords`; when the field is empty it falls back to managed tag titles. The field is auto-filled from tags on save and can be edited. JSON-LD `keywords`, OG `article:tag`, and news sitemap `news:keywords` continue to use managed tag titles.
7. **Sitemap/robots/canonical/redirects** stay in [`07-seo-and-redirects.md`](07-seo-and-redirects.md), updated for `/article/{id}/{slug}`, tag pages, and `/trending`.

## 2. Effective SEO values (auto fallback chains)

`getEffectiveSeo(doc, context)` returns a typed object. Precedence is top to bottom:

| Field | Article | Category / Tag / Trending | Static page | Home |
| --- | --- | --- | --- | --- |
| **Title** | `meta.title` (SEO plugin) → article `title`; append `\| {siteName}` only if the combined string fits the guidance (≈60-65 chars), else keep title alone. | `{name} - {siteName}` (no SEO override fields on categories/tags/trending in v1); page N adds `- صفحة {N}` | `meta.title` (SEO plugin) → `{page.title} - {siteName}` | `{siteName}` / `{siteName} - {tagline}` from site settings |
| **Description** | `meta.description` → `excerpt` (truncated at word boundary ≈160 chars) | `description` field → auto Arabic sentence "أحدث المقالات والأخبار حول {name} في {siteName}." | `meta.description` → first plain text ≈160 chars from content → site description | `siteSettings.siteDescription` |
| **Canonical** | `/article/{id}/{encodedSlug}` | `/category/{encodedPath}`, `/tag/{encodedSlug}`, `/trending`; page N self-canonical | `/{encodedSlug}` | `/` |
| **Share image** | `meta.image` → cover `og` (1200×630 fallback chain) → default OG | default OG image (or category/tag image if added later) | `meta.image` → first media block image → default OG | site default OG image |
| **OG type** | `article` + `article:published_time`, `article:modified_time`, `article:section`, `article:tag` per tag | `website` | `website` | `website` |
| **Robots** | `index, follow` (published only) | indexable category/trending; tag only if indexability rule passes; else `noindex, follow` | `index, follow` | `index, follow` |
| **Meta keywords** | `meta.keywords` (manual, auto-filled from tag titles when empty) → tag titles (no `#`); emitted as `<meta name="keywords">` | n/a | `meta.keywords` (manual) | n/a |
| **Schema type** | `NewsArticle` / `AnalysisNewsArticle` / `OpinionNewsArticle` by `articleType`; `interview` uses `NewsArticle` | `CollectionPage` + `ItemList` (+ `BreadcrumbList`); home `WebPage`; author pages `ProfilePage`/`Person`; `/authors` `CollectionPage` | `WebPage` / `AboutPage` / `ContactPage` via page field | `WebPage` |

Shared rules:

- **Title length helper:** use grapheme/code-point safe length; don't cut mid-word. For article titles longer than ~110 chars, JSON-LD `headline` keeps the real title (Google guidance says headline should be concise; do not fabricate a different one). Meta title override is the editor's tool for shortening search titles.
- **Description helper:** strip HTML/Lexical to plain text, collapse whitespace, truncate at word boundary to ≤160 chars (target 120-160), append "…" only when truncated. For Arabic, respect grapheme clusters (diacritics attached) — test. No duplicate description across different articles when excerpts are unique; fallback site description is last resort.
- **Image helper:** absolute URL via `absoluteMediaUrl()`; width/height from media doc; `og:image:alt` from media `alt` or `caption` or title; priority chain in `07` section 2.2. `next/image` uses relative URL; metadata uses absolute URL.
- **Canonical helper:** all paths built via `lib/urls.ts` (`articlePath({id, slug})`, `tagPath(slug)`, `categoryPath`, `pagePath`, `trendingPath`, `absoluteUrl`). Query strings (UTM etc.) stripped. Trailing slashes absent.
- **Metadata builder:** `buildMetadata()` in `lib/seo/metadata.ts` returns Next `Metadata`; root layout sets `metadataBase`, default title template only where used, default OG; each route calls `generateMetadata()` with its effective SEO object. Home/category/article/tag/page/search/404/trending all covered. Search and 404 `noindex`. Preview/draft responses `noindex, nofollow` and `no-store` at header/metadata level.
- **Noindex header** for `/admin*` and non-media `/api/*` at Caddy/proxy remains defense in depth; tag pages use meta robots from metadata.
- **`og:locale`** optional `SITE_OG_LOCALE`; omit if unset. Single Arabic site → no hreflang.
- **Article section:** primary category title only (not ancestors). The visible breadcrumb carries the hierarchy.
- **URL encoding:** examples below show the real percent-encoded form where Arabic appears; in this doc `<encoded-slug>` means `encodeURIComponent(slug)`. JSON-LD, canonical, OG `og:url`, sitemaps, `<loc>`, and purge targets must use the identical encoded absolute URL.
- **Author:** `authorName` snapshot for the byline; Person name plus the absolute current author profile URL when the public profile exists; no email. Update `authorName` when an admin reassigns the author; purge the article on reassignment and on public profile changes.

## 3. Schema graph (JSON-LD)

### 3.1 Serialization and IDs

- Build a typed `SchemaGraph` in `lib/seo/schema.ts`. Each public page renders **one** `<JsonLd graph={...} />` script with `{"@context":"https://schema.org","@graph":[...]}`. Admin/preview pages render none.
- Stable IDs (absolute, encoded):
  - `https://<domain>/#organization` — Organization/NewsMediaOrganization
  - `https://<domain>/#website` — WebSite
  - `https://<domain>/#logo` — logo ImageObject (if logo exists)
  - `{canonicalUrl}#webpage` — WebPage/CollectionPage/ProfilePage/AboutPage/ContactPage
  - `{canonicalUrl}#article` — NewsArticle (or subtype)
  - `{canonicalUrl}#person` — Person on an author ProfilePage
  - `{canonicalUrl}#breadcrumb` — BreadcrumbList
  - `{canonicalUrl}#itemlist` — ItemList for listing pages
- Cross-reference by `@id` instead of duplicating full objects where validators accept it. Google's Article guidelines want `publisher` recognized; test whether `{ "@id": "…#organization" }` is accepted with the Organization node in the same graph. If Rich Results Test does not resolve a reference, include the minimal publisher object inline in the article node (name, logo) with the same `@id`; keep values identical. Verify at build.
- Escape serialized JSON: replace `<` → `\u003c`, `>` → `\u003e`, `&` → `\u0026`, U+2028 → `\u2028`, U+2029 → `\u2029` before placing in `<script type="application/ld+json">`. Never `dangerouslySetInnerHTML` anything except this escaped string.
- Dates: `publishedAt.toISOString()`, main doc `updatedAt.toISOString()` for `dateModified` (not draft save time); never future/invalid dates. Use the same ISO strings as OG `article:published_time`/`modified_time` and `<time datetime>`.
- Images: absolute URLs of real media variants. For NewsArticle include an `ImageObject` array with available variants: wide hero (`xlarge` 1920 or `large` 1400 or original), `og` 1200×630, `square` 500×500 (only include those that exist; at least `og`/original). Each has `url`, `width`, `height`, optional `caption` = cover caption or media alt. No tiny thumbnails.

### 3.2 Site-wide nodes (every public page graph)

**NewsMediaOrganization** (`@id` `#organization`):

```json
{
  "@type": "NewsMediaOrganization",
  "@id": "https://example.com/#organization",
  "name": "Site Name",
  "alternateName": "legal or short name if set",
  "url": "https://example.com/",
  "description": "Site description",
  "logo": { "@type": "ImageObject", "@id": "https://example.com/#logo", "url": "https://example.com/api/media/file/logo.png", "width": 512, "height": 512 },
  "sameAs": ["https://..."],
  "publishingPrinciples": "https://example.com/publishing-principles",
  "correctionsPolicy": "https://example.com/corrections-policy",
  "masthead": "https://example.com/masthead",
  "contactPoint": [{ "@type": "ContactPoint", "contactType": "editorial", "email": "newsroom@example.com" }]
}
```

- Include optional policy URLs/email only when set in `site-settings` (`publishingPrinciplesUrl`, `correctionsPolicyUrl`, `mastheadUrl`, `contactEmail`); never output empty strings or placeholders. `NewsMediaOrganization` is a subtype of Organization; verify Rich Results Test accepts it for publisher/article validation. If not, use `@type: ["Organization", "NewsMediaOrganization"]` or plain `Organization` with `additionalType` and record the change in the research log.
- `logo` required for Google News/Discover eligibility signals; if missing, omit the node property and fix before launch (default logo asset).

**WebSite** (`@id` `#website`):

```json
{
  "@type": "WebSite",
  "@id": "https://example.com/#website",
  "url": "https://example.com/",
  "name": "Site Name",
  "description": "Site description",
  "inLanguage": "ar",
  "publisher": { "@id": "https://example.com/#organization" },
  "potentialAction": {
    "@type": "SearchAction",
    "target": { "@type": "EntryPoint", "urlTemplate": "https://example.com/search?q={search_term_string}" },
    "query-input": "required name=search_term_string"
  }
}
```

- Omit `potentialAction` when the `search` flag is off. SearchAction is semantically valid schema.org; do not promise a Google sitelinks search box rich result (support changes; verify current docs, not a launch gate).

### 3.3 Page nodes

**WebPage base** (`@id {canonical}#webpage`): `@type`: `WebPage` on home, `AboutPage` / `ContactPage` on matching static pages, `CollectionPage` on category/tag/trending/authors listings, `ProfilePage` on author profiles. Properties: `@id`, `url`, `name` (effective title/heading), `description`, `isPartOf` `{ "@id": "#website" }`, `about` or `publisher` `{ "@id": "#organization" }`, `inLanguage: "ar"`, `datePublished`/`dateModified` on editorial pages when meaningful (static pages), `breadcrumb` `{ "@id": "{canonical}#breadcrumb" }` when a visible breadcrumb exists, `primaryImageOfPage` on pages with a main image (optional).

**Article** (`@id {canonical}#article`): type from `articleType`: `news`/`interview` → `NewsArticle`, `analysis` → `AnalysisNewsArticle`, `opinion` → `OpinionNewsArticle`. If Rich Results Test rejects a subtype, fall back to `NewsArticle` for all and keep `articleType` as a visible label only; record the decision.

```json
{
  "@type": "NewsArticle",
  "@id": "https://example.com/article/1234/%D8%B9%D9%86%D9%88%D8%A7%D9%86-%D8%A7%D9%84%D8%AE%D8%A8%D8%B1#article",
  "url": "https://example.com/article/1234/%D8%B9%D9%86%D9%88%D8%A7%D9%86-%D8%A7%D9%84%D8%AE%D8%A8%D8%B1",
  "mainEntityOfPage": { "@id": "https://example.com/article/1234/%D8%B9%D9%86%D9%88%D8%A7%D9%86-%D8%A7%D9%84%D8%AE%D8%A8%D8%B1#webpage" },
  "isPartOf": { "@id": "https://example.com/#website" },
  "headline": "عنوان الخبر",
  "description": "ملخص الخبر",
  "image": [
    { "@type": "ImageObject", "url": "https://example.com/api/media/file/cover-1920.jpg", "width": 1920, "height": 1080, "caption": "..." },
    { "@type": "ImageObject", "url": "https://example.com/api/media/file/cover-og.jpg", "width": 1200, "height": 630, "caption": "..." }
  ],
  "datePublished": "2026-12-18T10:15:00.000Z",
  "dateModified": "2026-12-18T12:30:00.000Z",
  "author": [{ "@type": "Person", "name": "اسم الكاتب", "url": "https://example.com/author/12/..." }],
  "publisher": { "@id": "https://example.com/#organization" },
  "articleSection": "سياسة",
  "keywords": "الوسم الأول, الوسم الثاني",
  "inLanguage": "ar",
  "isAccessibleForFree": true
}
```

Rules:

- `author` is a Person with `name` = `authorName` and, when the public author projection resolves a profile, `url` = absolute canonical author page; no email. Multiple authors not supported (one author snapshot). The author profile page uses `ProfilePage` with `mainEntity`/`about` pointing to the Person, plus a visible works `ItemList` and breadcrumb.
- `publisher`: use the Organization reference or the inline minimal Organization (name + logo) if validator needs it; same `@id`.
- `articleSection` = category title; `keywords` = tag titles comma-separated (plain, no `#`); omit if no tags.
- `image` = variants as above; `caption` from `coverCaption`/media `alt`; all absolute and crawlable via `/api/media/file/` robots Allow.
- `headline` = article title (real, not truncated); `description` = effective description.
- No `interactionStatistic`, no view/like counts, no fake `aggregateRating`/`review`, no `citation`, no `wordCount` unless truly computed (optional; skip).
- `dateModified` from main row `updatedAt`; only changes on admin publish of pending edits, not on draft save. `datePublished` from `publishedAt`. Timezone ISO UTC `Z` is valid; keep consistent with OG/`<time>`.
- `articleBody` not required; don't include full body in JSON-LD (page weight/duplication).
- `interview` uses `NewsArticle`; no extra schema types in v1.

**BreadcrumbList** (`@id {canonical}#breadcrumb`): only where a visible breadcrumb exists (article, category, tag, trending, static pages; home no breadcrumb). Items with `position` starting 1, `name` Arabic, `item` absolute canonical URL. Article trail: الرئيسية → ancestor categories → category → article title (last item may omit `item`; including canonical article URL is fine). Category trail: الرئيسية → ancestors → current. Tag: الرئيسية → tag title. Pages: الرئيسية → page title. Do not mark up breadcrumbs that are not visible.

**CollectionPage + ItemList** (`@id {canonical}#itemlist`): category (page 1 and N), tag page, trending page. `mainEntity` = `ItemList` with `numberOfItems` = items on this page, `itemListOrder: "https://schema.org/ItemListOrderDescending"`, `itemListElement`: `ListItem` `position` 1..n, `url` = article canonical URL, `name` = article title. Mark up current-page items only; pagination is represented by separate self-canonical pages, each with its own `CollectionPage` and `ItemList`. `ItemList` URLs must match visible cards. If a page has zero articles, omit `mainEntity`.

**Tag page:** `CollectionPage` + `ItemList` (when items exist) + `BreadcrumbList`. The noindex gate is separate from schema: a thin tag page still gets valid page/breadcrumb markup.

**Trending page:** `CollectionPage` + `ItemList` (when items exist) + `BreadcrumbList`; items = the visible pinned + active trending list for that page. If there are no items, render the empty state, omit `ItemList`, and use `noindex, follow` (documented in [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md)).

**Author pages:** `/authors` is `CollectionPage` + `ItemList` of public staff profiles. `/author/{id}/{slug}` is `ProfilePage` whose `mainEntity`/`about` is a `Person` (`name`, `url`, optional `jobTitle`, `description`, `image`), with the profile's visible works in an `ItemList` (`hasPart`) and a `BreadcrumbList` (Home › الكتّاب › author). Never include email or private account fields. `/authors` and author profiles are omitted from schema/sitemap when empty or when no works exist.

**Home page:** `WebPage` (`@id /#webpage`) + site nodes. Do not add an `ItemList` because the home layout changes editorially; site nodes provide organization/website. No BreadcrumbList.

**Search:** no JSON-LD (noindex, no-store). **404/500:** no JSON-LD. **Preview:** no JSON-LD/noindex.

### 3.4 Page → graph map

| Page | Nodes in `@graph` | Notes |
| --- | --- | --- |
| Home `/` | NewsMediaOrganization, WebSite, WebPage | `WebPage` isPartOf website. |
| Article `/article/{id}/{slug}` | Organization, WebSite, WebPage, NewsArticle (or subtype), BreadcrumbList | Visible breadcrumb required. |
| Authors directory `/authors` | Organization, WebSite, CollectionPage, ItemList, BreadcrumbList | Staff with ≥1 published article; noindex when empty. |
| Author profile `/author/{id}/{slug}` (+ page N) | Organization, WebSite, ProfilePage, Person, ItemList, BreadcrumbList | Canonical by id + current name slug; only public profile fields. |
| Category `/category/{path}` (+ page N) | Organization, WebSite, CollectionPage, ItemList, BreadcrumbList | Category descendants included in listing; items are current page. |
| Tag `/tag/{slug}` (+ page N) | Organization, WebSite, CollectionPage, ItemList (if items), BreadcrumbList | Indexability gate separate from schema. |
| Trending `/trending` | Organization, WebSite, CollectionPage, ItemList, BreadcrumbList | Only when `trendingPage` flag on. |
| Static page | Organization, WebSite, WebPage/AboutPage/ContactPage, BreadcrumbList (if visible) | Contact page has the form block; ContactPage type. |
| Search | none | noindex/no-store. |
| Admin/API/preview | none | noindex. |

## 4. Admin SEO system

1. **Payload SEO plugin** on `articles` and `pages`: `meta.title`, `meta.description`, `meta.image`, and `meta.keywords` with Arabic labels/help. On article save, `autoFillArticleSeo` fills these fields from the article title, excerpt, cover image and tag titles, and keeps them in sync while they still match the automatic value. A manual edit is preserved; clearing a field returns it to automatic on the next save. Pages keep the blank-fallback behavior for title/description/image and manual keywords. Effective helpers still provide fallbacks for any blank/legacy field, so public output never depends on a previous save. Tags/categories do not get SEO override fields in v1 (auto only).
2. **Effective preview/checklist component** in the article SEO section (Payload custom UI field; verify API in 3.97):
   - shows computed Google-style preview: title (effective, char count), description (effective, char count), canonical URL with ID + current slug, OG image thumbnail/status, schema type, robots;
   - pre-publish checklist (section 4.3);
   - client component receives form values via Payload form hooks; if custom component cannot read sibling fields cleanly in installed version, fallback: a read-only preview route or save-time warnings + field descriptions; record the fallback in research log. Not a launch blocker if fallback gives equivalent checks server-side.
   - **Current status (19 Dec 2026):** custom client panel is deferred. Fallback active: publish-time `auditArticle` warnings are logged server-side, field help descriptions remain, and the article/page admin Preview button renders the draft/public page through the shared effective-SEO helpers. See [`23-implementation-review.md`](23-implementation-review.md).
3. **Checklist (warnings, not hard publish blocks unless marked error):**

| Check | Severity | Rule |
| --- | --- | --- |
| Title present / length | error if missing (validation) / warning if > 70 chars | Arabic length via code points; warning only. |
| Excerpt present / length | error if missing (already required on publish) / warning if < 80 or > 300 chars | Excerpt powers description/lead. |
| Slug non-empty Arabic-friendly | warning if Latin-only or fallback `news` | No transliteration; editor sees Arabic slug. |
| Cover image + alt | error on publish (existing required) / error if cover alt empty | Media validation enforces alt on upload; check cover. |
| Category | error on publish | Required. |
| Tags count | warning if 0 | Recommended 1-10; don't spam. |
| SEO title/description effective lengths | warning > 65 / > 160 chars | Suggests override or shorter excerpt. |
| OG image available | warning if no cover/default OG | Default OG owner asset required before launch. |
| Article type set | info | Default news. |
| Headings | warning if body has no H2/H3 and > 500 chars | Editorial hint only. |
| Related manual | info | Fallback automatic. |

   Warnings never block a valid news publish; errors mirror required fields/Payload validation so there is one source for hard rules.
4. **Server-side helpers:** `auditArticle()`, `getEffectiveSeo()` are pure and unit-tested; the same helpers feed metadata, schema, sitemap, checklist, and preview, so UI and public output cannot disagree.
5. **Site settings additions** (optional, admin-only fields): `publishingPrinciplesUrl`, `correctionsPolicyUrl`, `mastheadUrl` (https URLs validated) for NewsMediaOrganization; `contactEmail` already exists; `organizationSameAs` exists for verified official profiles. Never invent handles or profile URLs. No separate `twitterHandle` field in v1; add one only through the feature playbook if the SEO builder needs it.
6. **Search Console:** verify domain property via DNS (preferred) or HTML meta/verification file (if a static verification file is added, keep it in `public/` and allow in robots); submit both sitemaps; inspect URL/robots/media; record evidence. Google News/Discover inclusion is not guaranteed.
7. **No black-hat/auto-spam:** no auto-generated doorway pages, no hidden keyword lists, no fake authors, no translated duplicates. Auto SEO means complete metadata/schema, not gaming rankings.

## 5. Sitemap, robots, and URL updates

- Canonical article URLs in sitemaps/news sitemap are `/article/{id}/{encodedSlug}` (see ADR-0005).
- `/sitemap.xml`: home, published articles, categories, pages, **indexable tag pages only** (description + >=3 published), `/trending` when `trendingPage` flag on and at least one trending item. Exclude noindex tags, drafts, search, admin, API, pagination, preview, redirects.
- `/news-sitemap.xml`: `/article/{id}/{encodedSlug}` URLs; last 48h; max 1000; `news:keywords` = tag titles (comma-separated, no `#`) if present; `news:language` `ar`; `news:name` site name; ISO `publishedAt`.
- Robots: unchanged rules plus `/search` still disallowed; do not block `/tag/` or `/trending`; media Allow stays; both sitemaps listed. If a module is disabled, its routes are 404 and omitted from sitemap; robots need not change (a 404 is fine, or add Disallow only if permanent removal; avoid extra rules).
- Sitemap lastmod: article updatedAt; category updatedAt; page updatedAt; tag use tag `updatedAt` (or omit if noisy); trending use newest item updatedAt or omit. Do not fake lastmod.
- Purge both sitemap URLs on content/module changes; `/trending` and tag URLs purged per [`09-caching-and-performance.md`](09-caching-and-performance.md) and [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md).

## 6. Implementation checklist

- [ ] `src/lib/seo/` helpers: effective SEO, metadata builder, schema graph builders, JSON-LD escape, title/description/image helpers; unit tests.
- [ ] All routes call `buildMetadata()`; home, article, category, tag, trending, static page, search, 404, preview covered.
- [ ] Root layout sets `metadataBase`, default metadata, no Organization JSON-LD duplication (graph rendered once per page).
- [ ] Article page renders visible full breadcrumb (Home → category path → title); category/tag/trending/pages render visible breadcrumb where BreadcrumbList is emitted.
- [ ] Tag pages implement indexability gate and matching `robots` meta; sitemap uses same helper.
- [ ] Schema graph: Organization/NewsMediaOrganization, WebSite (+SearchAction if search flag on), WebPage/AboutPage/ContactPage/ProfilePage, CollectionPage+ItemList, Person/profile URL, NewsArticle subtypes (fallback verified), BreadcrumbList, ImageObject; one `@graph` script/page; escaped `<`/`>`/`&`/U+2028/U+2029.
- [ ] Admin SEO preview/checklist (or documented fallback) + server-side `auditArticle`; no warnings block publish; errors match validation.
- [ ] Site settings policy URLs/contact email optional fields; validation `https://`; omitted when empty.
- [ ] `/sitemap.xml` and `/news-sitemap.xml` updated for new paths/tags/trending; robots verified; purge hooks updated.
- [ ] Tests: metadata/JSON-LD assertions for home, article, category, tag indexable/noindex, trending, page, search, 404; Rich Results Test / Schema Markup Validator for one of each; record results.
- [ ] Search Console verification/sitemap submission at launch; owner told inclusion is not guaranteed.
- [ ] No view/like `interactionStatistic`, no fake ratings/reviews/citations. The owner-requested `<meta name="keywords">` is emitted from `meta.keywords` (auto-filled from tags, editable); tests cover the output and note that major engines ignore it.

## 7. Sources to re-check at build

- Google Search Central: Article structured data (`NewsArticle`, `AnalysisNewsArticle`, `OpinionNewsArticle` support), Breadcrumb, CollectionPage/ItemList/carousel guidelines, Organization/NewsMediaOrganization/WebSite/SearchAction, News sitemap, robots.txt, sitemap protocol, Search Console verification.
- Schema.org: NewsArticle, AnalysisNewsArticle, OpinionNewsArticle, NewsMediaOrganization, WebSite, SearchAction, CollectionPage, ProfilePage, Person, ItemList, BreadcrumbList, ImageObject, AboutPage, ContactPage.
- Next.js: Metadata API, `generateMetadata`, `metadataBase`, `alternates.canonical`, Open Graph/Twitter fields, script rendering; `permanentRedirect`/`notFound`.
- Payload SEO plugin field shapes; custom admin components/form state API in Payload 3.97.
- Cloudflare cache for 3xx and XML; Arabic URL encoding in metadata/JSON-LD/sitemaps/purge.
