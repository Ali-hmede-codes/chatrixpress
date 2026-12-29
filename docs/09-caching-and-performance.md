# 09 - Caching, purge, and performance

**Status:** Decided by [ADR-0002](adr/0002-cloudflare-edge-cache-with-dynamic-origin.md); purge rules extended by [ADR-0006](adr/0006-modular-features-and-flags.md), [ADR-0007](adr/0007-managed-hashtags-and-tag-hub.md), [ADR-0008](adr/0008-curated-design-and-editorial-trending.md), [ADR-0009](adr/0009-public-author-pages-and-article-video.md), and [ADR-0010](adr/0010-simplified-editor-and-uploaded-video.md) (uploaded video files).
**Verify at build:** Cloudflare free-plan Cache Rules, cache key/Vary behavior, purge API URL limits, purge-everything rate limits, rate-limit rule allowance; Next.js `proxy.ts` header behavior and image optimizer defaults.
**Related:** [`04-data-model.md`](04-data-model.md), [`07-seo-and-redirects.md`](07-seo-and-redirects.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md).

## 1. Caching model

### Layers

| Layer | What | TTL / invalidation |
| --- | --- | --- |
| Browser | HTML, CSS/JS, images | HTML: `max-age=0` (revalidate); static assets long-lived; media browser cache 7 days |
| Cloudflare edge | Public HTML, sitemaps, media files, `/_next/image`, `/_next/static` | HTML/sitemaps: 300s fallback + publish purge; media & optimized images: long TTL (up to 30 days) |
| Next app origin | **No shared page cache** for public HTML. Next's image optimizer has a local disk cache for optimized images. | Image cache is recreatable; no content data lives only here |
| PostgreSQL | Content and query cache | Normal DB cache; indexes for hot queries |
| Local media | Originals + Payload sizes | Immutable files; new upload replaces reference |

### Shared public reads on the origin (ADR-0031)

The origin still renders every page, but anonymous database reads are shared in process memory for 30 seconds and cleared by the purge helpers on every public change. See [ADR-0031](adr/0031-short-lived-public-read-cache.md). Any new hook that changes public content must call `purgeUrls()` or `purgeEverything()`.

### Why no Next.js ISR/page cache in v1

- Next.js ISR would put a cache inside each app container. Publish invalidation would have to reach every replica and would break the stated "stateless app, add a second server later" goal.
- Next.js static generation at build would make Docker builds depend on a live database and migration order. Cloudflare edge caching avoids that: images build anywhere, and the app container holds no unique state.
- Payload and Next Cache Components are not combined here; we do not use `use cache`/`cacheTag`. See ADR-0002 for the superseded preliminary idea.

If origin CPU later becomes the bottleneck, revisit with a measured ADR: shared cache handler, Next ISR with coordinated invalidation, or a separate cache tier. Do not silently reintroduce local page caching.

## 2. Origin headers (Next.js + Payload)

Set by `proxy.ts` for public HTML and by route handlers for XML. Caddy must not overwrite these public cache headers with `no-store`.

| Response | `Cache-Control` | Other headers |
| --- | --- | --- |
| Public HTML (anonymous, GET/HEAD, 200) | `public, max-age=0, s-maxage=300, stale-while-revalidate=60` | `Vary` should not include cookies. No `Set-Cookie`. |
| Public HTML with staff/draft cookie or preview query | `private, no-store` | `X-Robots-Tag: noindex, nofollow`; Cloudflare bypass rule also matches |
| Search page | `private, no-store` | `X-Robots-Tag: noindex, follow` |
| Admin `/admin*` | `private, no-store` (Payload default/verify) | `X-Robots-Tag: noindex, nofollow` |
| `/api/*` non-media | `private, no-store` (verify per route; forms submissions POST not cached) | `X-Robots-Tag: noindex, nofollow` |
| Media file `/api/media/file/*` | `public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400` via Payload `modifyResponseHeaders` | `X-Content-Type-Options: nosniff`; no cookies; `Vary` not on cookies |
| Video file `/api/videos/file/*` | Same long-lived cache headers via Payload `modifyResponseHeaders`; byte-range requests are supported (`Accept-Ranges: bytes`, 206) | `X-Content-Type-Options: nosniff`; no cookies; range responses cacheable at the edge after verification |
| `/_next/image` | Next sets `Cache-Control` based on `images.minimumCacheTTL`; configure e.g. 30 days | WebP only (see section 6) |
| `/_next/static/*` | `public, max-age=31536000, immutable` | |
| `/sitemap.xml`, `/news-sitemap.xml` | `public, max-age=0, s-maxage=300, stale-while-revalidate=60` | `Content-Type: application/xml; charset=utf-8` |
| `/robots.txt` | static output; cacheable (default) | |
| 404 / 500 | Do not force public caching; Cloudflare should not cache app 404/500 under the HTML rule (restrict rule to response code 200 if supported; else skip long TTL) | |

Implementation notes:

- `proxy.ts` runs on matched public paths and sets `Cache-Control` only when there is no staff/draft preview cookie and no preview/draft query param. It does not query the database and is **not** an authorization layer.
- Upload routes `/api/media` and `/api/videos` are excluded from the proxy matcher so Next's proxy does not buffer/truncate bodies (default 10 MB). This was verified with an 11 MB direct video upload.
- Verify that Next's dynamic renderer does not overwrite the header set by `proxy.ts`. A production-build check on 19 Dec 2026 confirmed anonymous `/`, `/article/...` (Arabic slug), `/category/...` (Arabic slug), `/tag/...` (Arabic slug), `/authors`, canonical `/author/...` profile URLs, and both sitemaps return `public, max-age=0, s-maxage=300, stale-while-revalidate=60`; `/search` returned `private, no-store` with `X-Robots-Tag: noindex, follow`. Re-run the full matrix (trending/static/flag-off/404/no `Set-Cookie`) before launch.
- Article and static-page routes call `draftMode()` and only call `payload.auth` when draft mode is actually on. Anonymous production `/` had no `Set-Cookie`; the full HTML cache matrix must still confirm every route has no anonymous cookies and no `Vary: Cookie`.
- Preview exits/changes are never cached: `/next/preview` and `/next/preview/exit` use `private, no-store`, `noindex, nofollow`, `Referrer-Policy: no-referrer`; `__prerender_bypass` is in the proxy bypass list. Preview pages drop JSON-LD and send no-store even if the target is already published.
- The proxy applies the public cache header to any anonymous public GET path, including 404/500 responses. The 404 page's metadata is `noindex`, but the Cloudflare HTML cache rule must restrict caching to successful responses (or otherwise exclude error statuses) so a transient 404 is not stored at the edge. Verify this in the Cloudflare test matrix.
- Do not set `Vary: Cookie` on public pages. Cloudflare does not key on Cookie and it would destroy cache hit rate. Cookie-based bypass is handled by Cloudflare Cache Rules and `proxy.ts` `no-store`.

## 3. Cloudflare Cache Rules (design)

Exact expression syntax must be verified in the Cloudflare dashboard/API at build. Rules are listed in evaluation order; the first matching rule with a terminal action wins. Use GET/HEAD only for cacheable rules; Cloudflare never caches POST/PUT/PATCH/DELETE by default.

| Order | Rule name | Match (design) | Action |
| --- | --- | --- | --- |
| 1 | Bypass admin, preview, internal, search | path starts with `/admin` OR `/next/` OR `/api/internal/` OR path equals `/search` | **Bypass cache** |
| 2 | Bypass staff and draft cookies/params | cookie contains `chatrixpress-token` OR cookie contains `__prerender_bypass` OR query contains `draft=true` OR `preview=` (match configured preview params) | **Bypass cache** |
| 3 | Bypass non-media API | path starts `/api/` AND NOT path starts `/api/media/file/` AND NOT path starts `/api/videos/file/` | **Bypass cache** |
| 4 | Media and video files (anonymous GET/HEAD) | path starts `/api/media/file/` OR `/api/videos/file/` AND method GET/HEAD | Eligible for cache; Edge TTL 1 month; Browser TTL 7 days. Cache only 200/206? verify eligible status handling. |
| 5 | Next optimized images | path starts `/_next/image` AND method GET/HEAD | Eligible for cache; Edge TTL 1 month (or `respect origin` with Next minimumCacheTTL >= 30 days) |
| 6 | Next hashed static assets | path starts `/_next/static/` AND method GET/HEAD | Eligible for cache; Edge TTL 1 year; Browser TTL respect origin (`immutable`) |
| 7 | Public HTML and XML | host equals `<domain>` AND method GET/HEAD AND not matched by earlier bypass rules | Eligible for cache; Edge TTL 300 seconds (fallback; explicit override or respect origin if verified); Browser TTL respect origin. Do not ignore query string in v1. Restrict to status 200 if UI supports response-code matching. |

Notes and cautions:

- The order ensures `/api/media/file/...` and `/api/videos/file/...` are cached while other `/api/*` is bypassed. It also ensures a logged-in staff browser never receives a cached public page or stale preview.
- Do not use "Cache Everything" page rule or a blanket cache rule over `/api/*`. Payload REST responses, sessions, and jobs must never be cached at the edge.
- `Set-Cookie` responses should not be cached by Cloudflare by default; verify no public page sets cookies.
- Query strings: v1 keeps them in the cache key. `?utm_source=...` creates a separate cache entry (still cached, lower hit rate). Do not ignore query strings until preview/draft bypass rules and pagination behavior are proven safe. Search is bypassed.
- `/_next/static/*` hashed assets are cached by Cloudflare defaults, but rule 6 is added so the HTML rule's 300-second TTL does not shorten them; verify default/override behavior in the spike.
- Cloudflare Cache Rules count on the free plan is limited; keep the rule set to these few and record the plan limit at build.
- Run a cache-matrix test (section 7) before launch. If HTML caching cannot be enabled on the owner's free account/zone, **stop** and revisit ADR-0002.

## 4. Publish-triggered purge

### 4.1 Utility

`src/lib/cloudflare.ts` exports server-only functions:

- `purgeUrls(paths: string[]): Promise<void>`
  - Normalize paths to absolute `https://<domain>{encodedPath}`; de-duplicate; drop invalid/external paths.
  - Chunk to the API's per-request URL limit (verify current limit; commonly 30 URLs per call on free plans). Do not assume an unlimited batch.
  - `POST https://api.cloudflare.com/client/v4/zones/${CLOUDFLARE_ZONE_ID}/purge_cache` with `Authorization: Bearer ${CLOUDFLARE_API_TOKEN}` and JSON `{ files: [...] }`.
  - Timeout (e.g. 5 seconds), small retry (1-2, short backoff) for network/5xx errors, log failures with path count and error message. Never log the token.
  - Never throw to a Payload hook caller in a way that rolls back content. Purge failure is an operational alert, not a content failure. Fallback edge TTL bounds staleness to 300 seconds.
  - No-op with a log line when `CLOUDFLARE_PURGE_ENABLED !== 'true'` (local dev/tests). Tests mock the fetch call.
- `purgeEverything(): Promise<void>`: `POST .../purge_cache` with `{ purge_everything: true }`. Use only for global changes: header, footer, site-settings, design-settings, feature-flags, categories (because the automatic header navigation changes on every page), and tag metadata update/delete. Includes sitemaps logically since everything is purged. Verify Cloudflare's rate limit for purge-everything; if it fails, log and rely on 300-second TTL.

The token is a scoped Cloudflare API token with **Zone -> Cache Purge** for this zone only. It lives only in the app container env. It is never exposed as `NEXT_PUBLIC_*`, never sent to the browser, and never logged.

All purge targets are built through `src/lib/urls.ts` so Arabic segments are `encodeURIComponent`-encoded exactly like canonical URLs, JSON-LD, and sitemap `<loc>` values. Optional module features contribute targets through registry `purgeContributors` and skip their targets when their flag is off ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)).

### 4.2 What to purge

| Change | Purge targets |
| --- | --- |
| First publish / publish pending draft | New article canonical URL `/article/{id}/{encodedSlug}`, `/`, each affected category page (category + all ancestors, page 1; optionally pages 2-3), affected tag hub URLs (each tag, only when `tagPages` flag on), `/trending` (when `trending` + `trendingPage` flags on), `/sitemap.xml`, `/news-sitemap.xml` |
| Article slug/title/category/tags/trending/articleType/cover/content change while published | New and old article canonical URLs, `/`, old and new category + ancestors, old and new tag hub URLs (for changed tags, when `tagPages` on), `/trending` (when enabled), sitemaps |
| Unpublish / delete published article | Old article URL, `/`, its category + ancestors, its tag hub URLs, `/trending` (when enabled), sitemaps |
| Category create/rename/move/order/delete | `purgeEverything()` — the automatic header category navigation appears on every public page, in addition to old/new category paths, home, and sitemaps. |
| Page publish/unpublish/delete, or a live title/slug change | `purgeEverything()` — the automatic footer links to every published page from every public page. A content-only edit of a live page purges only home, the sitemap and the page itself. |
| Any article publish, seen from other article pages | No extra purge: their "آخر الأخبار" list and "اليوم/أمس" labels refresh with the normal 5-minute edge lifetime |
| Homepage global save | `/`; if `showTrending`/`trendingMode`/`trendingStories` changed, also `/trending` (when enabled) and sitemaps |
| Header/footer/site-settings save | `purgeEverything()` |
| Ad, ad picture or ad settings save/delete | `purgeEverything()` (ads appear on the homepage and every article) |
| Ad start or end by time | No purge: the HTML carries the dates and the browser applies them on time ([ADR-0036](adr/0036-ads-system.md)) |
| Design settings save | `purgeEverything()` (tokens/data attributes affect every HTML page) |
| Feature flag toggle | `purgeEverything()` (routes may appear/disappear; sitemaps/schema/links change; dependency validation still enforced) |
| Tag metadata update (title/slug/description/aliases) or unreferenced tag delete | `purgeEverything()`; tag update also triggers search resync of affected articles ([`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md)) |
| Tag create | Nothing (no public hub until used; tag pages start noindex) |
| Author public profile change (name/jobTitle/bio/avatar) or author delete | `/`, `/authors`, `/sitemap.xml`, old and new `/author/...` URLs, and the author’s published article pages (the article author rail is part of their HTML); profile changes are rare and must update the homepage authors strip and author box |
| Media file replaced/deleted | Direct file URLs and generated size URLs. Next-optimized copies at `/_next/image?...` are not wildcard-purgeable; follow the "upload new media instead of replacing" rule. |
| Redirect create/update/delete | The `from` URL path (old and new if `from` changed) |
| Draft-only save by author or admin | **Nothing** (no public output changed) |
| Scheduled job execution | Runs through the normal publish/unpublish hooks; same purge targets |
| Trending expiry by time (`trendingUntil`/48h window passes) | No cron, no purge: origin queries filter by `now`; cached HTML may show the expired item for at most the 300s edge TTL. Publish/flag/homepage changes purge immediately. |

Category ancestors: load categories (small list), compute ancestor chain, build encoded paths. Descendants for category moves: traverse the in-memory tree. Tag targets: load the article's tags (old and new state on change/unpublish/delete) and only include `/tag/{encodedSlug}` when the tag hub exists and `tagPages` is on.

### 4.3 Hook integration and safety

- Article `afterChange`/`afterDelete`, category/page hooks, globals hooks (homepage/header/footer/site-settings/design-settings/feature-flags), tag hooks, and redirect hooks call the purge utility (directly or through registry `purgeContributors`).
- Hooks must distinguish draft-only saves from public changes. Check previous/next `_status`, old/new slug, old/new category, old/new tags, trending/trendingUntil change, and delete state. When a pending draft is saved, `_status` may remain `published` on the main doc while the draft version changes; **test the actual hook payload** and ensure a draft save does not purge (or at worst purging extra is harmless but noisy). Do not accidentally purge on every autosave.
- Scheduled publish jobs run without an admin request context; the purge utility is a simple `fetch` and does not depend on Next request APIs. This is another reason not to use `revalidatePath` inside jobs.
- Tag title/alias resync is separate from purge: purge clears HTTP caches; search resync updates `search` docs. A failed resync is logged and never throws into the tag save; admin reindex is the fallback.
- After a purge, the next request for each URL should be a Cloudflare miss; origin renders fresh content. If Cloudflare is slow to purge, wait a few seconds and check again.
- Author directory/profile reads use one staff projection plus one published count per staff account (the editorial team is small); public author pages do not call the admin users API. A cache purge is requested only when the public profile signature (`name`, `jobTitle`, `bio`, `avatar`) changes, not for login/session activity.
- Article video is a click-to-play facade (uploaded hero `videoFile`, external hero `videoUrl`, and inline `videoEmbed` blocks): the page ships a poster/fallback and a play button, and the YouTube/Vimeo iframe (privacy-enhanced hosts) or direct video element is inserted only after the reader activates it. This keeps initial page weight down and avoids third-party frame loads on every view. Videos are not preloaded; range requests begin only after playback is requested.
- The homepage top news bar is server-rendered and uses a CSS-only marquee over minimal item data; it has no client JavaScript. It makes no network requests while animating, pauses on hover/focus, and switches to a static scrollable strip under `prefers-reduced-motion`.
- Disabled optional modules return 404 from their route wrappers; because flag save calls `purgeEverything()`, previously cached 200 pages for those routes are cleared. Tests warm a disabled route's cache and verify purge then 404.

## 5. Database and origin performance

### Query rules

- Use Payload Local API in server components with `overrideAccess: false`, `depth` as low as possible (0-2), `select` only needed fields for lists, and explicit `limit`.
- Public listing queries: `where: { _status: { equals: 'published' } }` is already enforced by access; add explicit where for clarity only where it does not accidentally bypass access. Sort `-publishedAt`.
- Deduplicate per-request queries with React `cache()` (for example `getSiteSettings()`, `getHeader()`, `getFooter()`, `getFeatureFlags()`, `getDesignSettings()` called from layout and page). Flags and design settings are read from the DB/in-memory per request via memoized helpers, never fetched per component; no cookies or headers used for design.
- Parallelize independent queries (`Promise.all`) for home sections and article related data, but cap home sections to ~8 and related to 3-4.
- Tag hub: one tag lookup + one published count query + one page query, not N+1; indexability gate and article list use the same `now`/access rules. Trending: one pinned query by IDs (order restored in memory), one flagged query, one light query for the automatic ranking (100 articles, 8 fields, depth 0) and one query by IDs for the at most 20 ranked articles; never compute from views/likes (none exist).
- Avoid `depth` population of large relationships in lists; fetch category/author/media/tags fields needed for cards and use `select` (tags display uses title/slug only).
- Article body may be large; do not load full bodies for cards. Query list fields without `content` using `select`.
- Search page runs at most 2 queries (search + articles by IDs); no N+1.
- Add indexes listed in the data model, then verify with `EXPLAIN (ANALYZE, BUFFERS)` on production-like data for home ticker/latest, category listing, article by ID, article+tags relation, active trending, tag page count/list, breaking markers, and sitemap queries.
- No unbounded `pagination: false` on public lists except small globals/categories. Sitemaps can stream/paginate in batches; if archive grows large, paginate internally.
- Payload `maxDepth` default; keep explicit depth small.

### Homepage request path (measured 20 Dec 2026)

- `getSiteContext()`, `getAllCategories()` and `listPublicAuthors()` are request-memoized with React `cache()` (same pattern as flags/design settings), so metadata, layout and page share one read of the same data.
- The homepage starts the section article queries at the same time as the latest, breaking and trending reads. Trending pin IDs are resolved in one `id in` query; the latest-8 result feeds the automatic top lead (main/secondary/cards) directly, so the old manual main/secondary fill queries are gone.
- The homepage global is read at depth 0; categories are resolved from the memoized category list. The site continues to render dynamically (no shared Next page cache); Cloudflare remains the HTML cache layer per ADR-0002.
- Local owner/review runs use the production server (`npm run build` then `npm run start`). `next dev` compiles routes on demand and is not the performance baseline.
- Measured on the local seeded database: production warm home HTML TTFB was about 226-249 ms before the query plan change and about 146-184 ms after it; a cold home request was 539 ms; admin login about 395 ms; article/category pages about 60-110 ms. Dev-mode home was about 1.8-2.7 s because of on-demand compilation and is not used for owner browsing.
- Known follow-up: card/list article queries still include Lexical `content` because inline `videoEmbed` blocks drive the play indicator; if article bodies grow, add a maintained has-video boolean to article list queries. Depth 2 is still used for article card reads where populated media/category/author data is required.

### HTTP and asset performance

- Cloudflare provides Brotli/HTTP2/3 and TLS at the edge. Origin Caddy can enable `encode zstd gzip` for non-proxied tests if helpful; do not double-compress unexpectedly.
- Keep HTML small: no inline base64 images, no large client bundles. RSC payload counts; avoid passing entire Lexical documents to client components.
- Use `next/image` for all editorial images; set `sizes` accurately; WebP default, AVIF only after cache-key verification.
- Lazy-load images below the fold; `priority` for LCP hero only.
- Font: variable woff2, `font-display: swap`, preload only the needed file(s); the default `sans` pairing loads one family, `kufiHeadings` loads the Kufi headings family as well; subset if size is large and measure CLS/font payload before launch.
- No third-party scripts at launch (no analytics, ads, chat, social embeds, or engagement widgets). Share links are plain anchors; no view/like counters exist anywhere.
- `poweredByHeader: false`; remove unused JS.

### Next image optimizer notes

- `images.formats`: start with `['image/webp']`. **Reason:** Next image optimizer negotiates AVIF/WebP using the request `Accept` header; Cloudflare's default cache key does not vary on `Accept` like `Vary: Accept`. Caching both formats under one URL can serve an unsupported format. WebP is supported by all target modern browsers. If AVIF is desired later, verify Cloudflare handles the `Vary`/cache key safely (or use a separate URL/worker strategy) before enabling.
- `images.minimumCacheTTL`: set to a long value (e.g. 30 days) matching the Cloudflare edge TTL for `/_next/image`. The origin disk cache is recreatable and bounded by container disk; monitor.
- Keep `qualities` allowlist aligned with components (e.g. default 75 only) if Next 16 requires explicit qualities. Verify config key.
- `dangerouslyAllowSVG` stays false; SVG uploads are rejected.
- Remote patterns: none. Media URLs are root-relative so the optimizer reads local files through Next's internal handler, not via a public HTTP fetch loop.
- Verify `sharp` works in the standalone Alpine runtime image; test an anonymous `/_next/image` request after `docker compose up`.

## 6. Performance budgets and targets

| Area | Target |
| --- | --- |
| Cloudflare cached HTML TTFB | Under ~100 ms typical from nearby edge; measure with `curl -w` |
| Origin HTML TTFB (cache miss, no network) | p95 <= 500 ms on the VPS for article/home/category with seeded data; aim lower |
| Origin DB query (hot queries) | p95 < 20 ms; indexes verified |
| Cloudflare cache hit ratio (HTML) | Record after launch; expect high for home/articles. Purge/300s TTL means some misses. |
| LCP (75th percentile field/mobile lab) | <= 2.5 s |
| INP | <= 200 ms |
| CLS | <= 0.1 |
| Origin capacity | Baseline load test passes at planned concurrency with <1% errors and p95 under threshold; record numbers in launch report |
| Image sizes | No image wider than needed for its rendered slot; hero variants used; no original multi-MB image on mobile card |

## 7. Verification tests (must run before launch)

### 7.1 Cache matrix (anonymous unless noted)

| Request | Expected `cf-cache-status` on second identical request | Expected origin behavior |
| --- | --- | --- |
| `/` | HIT | Not contacted |
| Published article canonical `/article/{id}/{encodedSlug}` | HIT | Not contacted |
| Category page | HIT | Not contacted |
| Indexable tag hub `/tag/{encodedSlug}` | HIT | Not contacted |
| `/trending` (flags on, at least one item) | HIT | Not contacted |
| `/api/media/file/{file}` | HIT | Not contacted |
| `/_next/image?url=...` | HIT | Not contacted |
| `/sitemap.xml`, `/news-sitemap.xml` | HIT | Not contacted |
| `/admin` | BYPASS/DYNAMIC | Always origin |
| `/api/articles` | BYPASS/DYNAMIC | Always origin; published-only JSON |
| `/search?q=...` | BYPASS/DYNAMIC | Always origin; noindex |
| `/` with `chatrixpress-token` cookie (staff browser) | BYPASS/DYNAMIC | Always origin |
| `/` with `__prerender_bypass` cookie or preview query | BYPASS/DYNAMIC | Always origin, draft visible only to authorized preview |
| `POST /api/form-submissions` | Not cached | Origin |
| Unknown URL 404 | Not cached or short; never a stale 200 | 404 with Arabic page |
| Old article slug or missing-slug `/article/{id}` | Redirect 308; verify Cloudflare does not cache a wrong 200 | Canonical encoded location header |
| Thin tag hub | HIT | Origin HTML has `noindex, follow`; excluded from sitemap |
| Flag-disabled route (`/tag/...` with `tagPages` off, `/trending` with `trendingPage` off, `/search` with `search` off) | Not cached as 200 after flag purge; 404 | Origin returns 404 after purgeEverything |

Commands: `curl -sI https://<domain>/... | Select-String -Pattern 'cf-cache-status|cache-control|location|set-cookie|x-robots-tag'` (or `grep -i` on Linux). Record the actual outputs in the launch report.

### 7.2 Publish freshness test

1. Warm `/`, article, category, indexable tag hub, `/trending`, sitemaps, and media; confirm HIT.
2. As admin, publish a new article (or publish a pending draft changing the title) that has at least one tag. Also test flagging an article `trending` and pinning it in `homepage.trendingStories`.
3. Check purge log: targets include new/old article URL, `/`, category + ancestors, affected tag hub URLs, `/trending`, sitemaps; no token in logs.
4. Immediately request the article, home, category, tag hub, `/trending`, news sitemap. Expect a Cloudflare MISS/EXPIRED first then HIT, and fresh content on the first response.
5. As author, edit the now-published article and save draft. Confirm no purge call and public pages unchanged. Admin publishes; confirm purge and fresh content.
6. Admin saves `design-settings` and toggles a feature flag off: confirm `purgeEverything` call, fresh HTML with new tokens, and 404 for disabled route; toggle back on and confirm route returns with data intact.
7. Admin renames a tag and changes description: confirm `purgeEverything`, search resync (or logged reindex fallback), tag hub fresh HTML.
8. Simulate purge failure (disable token in a staging env): content still saves, error logged, public pages update within 300 seconds.
9. Tag hub indexability transition: publish the 3rd article for a described tag; confirm tag hub + sitemap purged and fresh HTML now indexable. Unpublish back to 2 and confirm noindex returns.

### 7.3 Header behavior test

- `curl -I` origin (through Caddy with host header or local) for public page: confirm `Cache-Control` public; no `Set-Cookie`; no `Vary: Cookie`.
- Confirm admin and API responses have no-store/private and `X-Robots-Tag` non-media.
- Confirm Next `proxy.ts` does not cache headers on 404/500 as public long-lived.

## 8. Load test outline (k6)

Full launch gate is in [`14-testing-and-launch.md`](14-testing-and-launch.md). Summary:

- **Before testing:** take a DB backup; use seeded production-like content (e.g. 100+ articles, 6 categories, images); ensure no real traffic impact; run during a quiet window.
- **Origin test (primary capacity signal):** run k6 from the VPS or an allowed test host against the origin with hostname resolution to the VPS, TLS verification disabled for the Origin CA cert or trusting the Origin CA. Scenarios: browse home -> article -> category; search occasionally. Ramp: 10 -> 50 -> 100 -> 200 virtual users; 5-10 minutes each; thresholds: `http_req_failed < 1%`, `http_req_duration p95 < 500 ms` for HTML, `p99 < 1500 ms`. Note that this is uncached origin traffic and therefore a conservative worst case. Image requests may hit Next optimizer; separate scenario with a small image mix.
- **Edge test (optional, modest):** a small run through Cloudflare to confirm cache HIT ratio and TLS behavior. Do not generate attack-level traffic against Cloudflare; respect their terms. If Cloudflare challenges the test, stop or use an allowed test hostname.
- **Watch during test:** CPU, memory, PostgreSQL connections, disk, container restarts, 5xx logs, response times.
- **Record:** VPS specs, commit/image tag, k6 script, scenario, RPS, VUs, error rate, p95/p99, cache hit ratio, bottlenecks, and tuning done.
- **Pass criteria:** documented target VUs handled with <1% errors and acceptable latency; no container OOM/restart; Cloudflare cache works; if the origin is slower than target, optimize queries/indexes/components before launch.

## 9. Tuning checklist

- [ ] Seeded content + production build; no dev mode.
- [ ] `docker stats` baseline memory/CPU recorded.
- [ ] PostgreSQL shared_buffers/work_mem defaults reviewed (container has 8 GB VPS; do not over-allocate; leave room for Next build-free runtime).
- [ ] Indexes created via migrations (including tags `key`/`slug` unique and trending/tag relation indexes); `EXPLAIN` results stored.
- [ ] Home/sections queries limited and parallel; no unbounded fetch; tags/trending queries counted (no N+1).
- [ ] Image sizes/sizes attributes tuned after Lighthouse inspection; AVIF still deferred behind WebP default.
- [ ] Cloudflare cache matrix passes (including tag hub, trending, disabled flag route); purge test passes.
- [ ] Load test passes; report stored with docs/launch evidence.
- [ ] Fallback TTL documented in the alert runbook.
- [ ] Design/flags/tag metadata purge-everything calls logged and verified; no secrets in logs.
