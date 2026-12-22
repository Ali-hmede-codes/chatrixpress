# ADR-0002: Cloudflare edge cache in front of a dynamic Next.js origin

- **Status:** Accepted, conditional on Phase 0 verification spike
- **Date:** 18 Dec 2026
- **Decision owners:** Build team
- **Supersedes:** Earlier preliminary planning idea of static generation / Next.js ISR or page cache for public HTML (not previously recorded as an ADR)
- **Related docs:** [`09-caching-and-performance.md`](../09-caching-and-performance.md), [`02-architecture.md`](../02-architecture.md), [`07-seo-and-redirects.md`](../07-seo-and-redirects.md), [`13-deployment-and-operations.md`](../13-deployment-and-operations.md)

## Context

The brief requires public pages to be "generated statically or cached and refreshed on publish", fast mobile performance, low cost, and the ability to add a second app server later without re-architecting. Candidate designs:

1. **Next.js ISR / page cache in each app container.** Fast at the origin, but the cache is local to the container. Publish invalidation must reach every replica. Next 16 Cache Components / `use cache` also adds framework constraints. Static generation at build time would require a database during Docker builds and couple image builds to migration order.
2. **Cloudflare edge cache in front of a dynamic origin.** Cloudflare caches public HTML, sitemaps, media, and `/_next/image` responses at the edge. The Next app renders every cache miss dynamically from PostgreSQL. Publish/unpublish/delete hooks call Cloudflare's purge API for affected URLs, with a 300-second edge TTL as a safety net. App containers hold no unique page cache; any number could serve misses. Docker builds need no database.
3. **Paid or external cache tier** (Redis, managed cache, Vercel). Adds cost/services and conflicts with the low-cost, three-container constraint.

The Cloudflare free plan is already required for DNS, TLS, and proxying. Cloudflare's default cache does not cache HTML, but Cache Rules and the purge API are designed for this use case. The main uncertainty is the exact behaviour/limits of Cache Rules and purge-by-URL on the owner's free-plan zone, which must be verified before building around it.

## Decision

Use **Cloudflare edge cache in front of a dynamic Next.js origin** for v1:

- **No Next.js ISR, page-level cache, or Cache Components/`use cache` for public HTML.** Public DB-backed pages are dynamic on the origin. Next's image optimizer disk cache is allowed because it is recreatable.
- **Origin response headers** for anonymous public HTML/XML (set by `proxy.ts` and sitemap route handlers):
  `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=60`
  Public pages do not set cookies, do not read request cookies unless in preview mode, and are not `Vary: Cookie` for anonymous readers.
- **No-store/private bypass** for staff sessions/draft cookies, `/admin*`, non-media `/api/*`, `/search`, preview routes, form submissions, errors (404/500), and any response with `Set-Cookie`.
- **Cloudflare Cache Rules** in order: bypass admin/preview/internal/search; bypass staff/draft cookies or preview/draft query params; bypass non-media `/api/*`; cache media files (`/api/media/file/*`); cache `/_next/image`; cache `/_next/static/*` hashed assets; cache remaining public HTML and XML with edge TTL 300 seconds, browser TTL respecting origin. Query strings stay in the cache key in v1. Exact rule expressions verified in Phase 0.
- **Publish-triggered purge:** Payload hooks call a server-only utility that posts affected absolute URLs (chunked to the API limit) to the Cloudflare purge API using a Zone Cache Purge-scoped token. Purge failures are logged and alerted but never roll back the content save; the 300-second TTL bounds staleness.
- **Purge targets:** changed article URL(s) (new and old), home, affected category paths plus ancestors, both sitemaps, page URLs, redirect source paths, media URLs on replace/delete; `purgeEverything` only for header/footer/site-settings changes. Draft-only saves purge nothing.
- **Deploys:** purge all public HTML after switching the app container, because a new build replaces hashed `/_next/static` chunks that cached HTML may reference.
- **Builds:** `next build` must not require a database. Any public page that tries to fetch at build time is a defect to fix, not a reason to pass DB credentials into the build.
- **Images:** start with WebP only (`images.formats: ['image/webp']`). AVIF requires verifying Cloudflare cache-key/Vary behaviour for content negotiation first.
- **Preview:** staff draft preview bypasses the edge via cookie/query and `no-store`; preview requires staff auth.

### Why this fits the constraints

| Requirement | How it is met |
| --- | --- |
| Public pages cached and refreshed on publish | Edge HTML cache + purge hooks; 300s TTL fallback |
| Stateless app / second server later | No shared page cache inside app containers; sessions in DB, media on shared volume, cache at edge |
| Docker build without production DB | All DB-backed pages dynamic at request time |
| Three services only | No Redis/cache container |
| Low cost | Cloudflare free plan features plus one VPS |
| Single invalidation target | One Cloudflare zone regardless of app replica count |

## Phase 0 verification spike (blocking for this ADR)

Before frontend/caching work is built on this decision, prove on a test hostname in the owner's Cloudflare zone (or an equivalent free-plan zone):

1. A Cache Rule caches anonymous HTML (`cf-cache-status: HIT` on a second request) while `/admin`, `/api/*` non-media, `/search`, and staff-cookie/preview requests bypass.
2. Origin `Cache-Control` produces the intended edge TTL; second request returns `HIT`; content changes on purge.
3. A server-side call to the purge API with a scoped token purges specific URLs (including Arabic percent-encoded paths) and they refresh immediately.
4. Media (`/api/media/file/*`) and `/_next/image` cache with long TTL and do not leak cookies/private headers.
5. The free plan allows the needed number of Cache Rules and rate-limit rules (record actual limits).

Record commands, headers, and screenshots/curl output in the research log and launch report. **If any of items 1-3 cannot be met, stop and revisit this ADR before building around it.**

### Fallback if the spike fails

Do not silently ship a different cache model. The owner/architect chooses one of:

- **TTL-only + purge-everything:** if by-URL purge is unavailable but purge-everything works, purge everything on publish and keep a short TTL. Acceptable only for a small site and if the owner accepts purge limits/rate limits.
- **Short TTL only (no purge):** only if the owner explicitly accepts up to 300 seconds of stale content after publish; this weakens "refreshed on publish" and must be recorded as a brief exception.
- **Server-side Next.js cache with publish invalidation:** if Cloudflare cannot cache HTML on the available plan, use a measured single-replica Next.js page cache or a shared cache handler invalidated on publish, and update this ADR. This gives up the "second replica trivially" goal and must be documented as such.
- **Paid Cloudflare feature or another cache tier:** requires owner approval and a new/updated ADR.

## Consequences

### Positive

- App stays stateless for page cache; rolling a second app container later does not require cache coordination (jobs runner still must run on only one instance).
- No database needed at Docker build time; images are portable.
- One purge target (Cloudflare) with a clear fallback TTL.
- No Redis or extra service.

### Negative / risks

- Anonymous first request after a purge/TTL expiry pays origin render cost; origin must be fast enough.
- Stale content for up to 300 seconds if purge fails or Cloudflare is slow.
- Depends on Cloudflare Cache Rules/purge API and plan limits. Must be re-verified if the Cloudflare plan or rules change.
- Query strings stay in the cache key, so UTM links lower hit rate (accepted in v1).
- Deploy requires a purge-all; otherwise cached HTML can reference removed JS chunks.
- Two-layer image caching (Next optimizer + Cloudflare) needs verification of `Accept`/Vary behaviour, so AVIF is deferred.
- Staff/preview cookie bypass must be exact; any missed bypass could serve cached public HTML to staff (annoying, not a data leak) or cache staff-only content (serious if public pages ever render staff data). Public pages must never render staff-only data.

## Verification required at build

- Run the Phase 0 spike and record evidence.
- Confirm `proxy.ts`/route-handler `Cache-Control` headers survive Next rendering; adjust mechanism if Next overwrites them.
- Confirm no `Set-Cookie` or `Vary: Cookie` on anonymous public responses.
- Test Arabic/percent-encoded URLs in purge calls; test chunking at the current API limit.
- Run the full cache matrix and publish freshness test in [`09-caching-and-performance.md`](../09-caching-and-performance.md).
- Confirm Cloudflare does not cache 404/500 responses as public HTML with long TTL.
