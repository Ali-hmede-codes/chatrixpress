# ADR-0031: Short-lived shared cache for public reads on the origin

- **Status:** Accepted
- **Date:** 25 Dec 2026
- **Amends:** [ADR-0002](0002-cloudflare-edge-cache-with-dynamic-origin.md) (origin data reads only; still no page cache, ISR or `use cache`)
- **Related docs:** [`09-caching-and-performance.md`](../09-caching-and-performance.md), [`07-seo-and-redirects.md`](../07-seo-and-redirects.md)

## Context

The owner reported that Search Console could not fetch the sitemap and asked for the fastest possible pages. ADR-0002 leaves every edge miss to a full database render and asks for a measurement before any origin cache. Measured in production mode with 3,000 articles of about 20 KB and 300 tags, on the development laptop:

| | Before | After |
| --- | --- | --- |
| `/sitemap.xml` | 3,300 ms every time | about 650 ms first, 14 ms repeated |
| Homepage | 197 ms | 38 ms |
| Article | 116 ms | 21 ms |
| Category | 62 ms | 18 ms |
| 40 homepage requests at once | 6.4 s | 1.1 s |

Cloudflare may also not be configured on a given install, in which case every visit is an edge miss.

## Decision

- `src/lib/public-cache.ts` keeps anonymous public reads in process memory: fresh for 30 seconds (sitemap: 5 minutes), then served for at most 5 more minutes while one refresh runs. Simultaneous requests share one load. At most 400 entries.
- Only `user: null` reads with access rules enforced go through it. Preview, admin, search and API reads never do.
- `purgeUrls()` and `purgeEverything()` clear it, also when Cloudflare is disabled, so publishing shows at once. Change hooks run before their transaction commits, so nothing is stored for 2 seconds after a clear.
- Article lists drop the article body and keep only the inline video block needed for the video badge.
- The sitemap reads URL fields only and counts tags in memory instead of one query per tag. If it cannot be built it answers `503` with `Retry-After`, never a partial list.
- `Intl` date formatters are created once instead of per date.
- Payload's `Critical-CH` header is limited to `/admin`. On public pages it made Chrome request each page twice on a first visit.

## Consequences

- A second app replica would not see the first one's clears: it could serve content up to about 5.5 minutes old, similar to the edge limit already accepted in ADR-0002.
- Changes made directly in the database, or by a separate process such as the migrator, can take the same time to appear.
- Every new hook that changes public content must call one of the purge helpers.

## Bug found on the way

The article and page purge hooks re-read the saved row outside the save's own transaction. They saw the old row, decided nothing had changed, and never purged on create, edit, unpublish or delete. They now read with the same `req`. An integration test covers publish and unpublish.
