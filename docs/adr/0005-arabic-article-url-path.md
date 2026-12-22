# ADR-0005: Arabic-first URLs use `/article/{id}/{arabic-slug}`

- **Status:** Accepted
- **Date:** 18 Dec 2026
- **Decision owners:** Build team (owner request)
- **Supersedes:** the URL path shape in [ADR-0004](0004-article-urls-id-plus-arabic-slug.md). The stable-ID and Arabic-slug principles are retained.
- **Related docs:** [`07-seo-and-redirects.md`](../07-seo-and-redirects.md), [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`21-seo-automation-and-schemas.md`](../21-seo-automation-and-schemas.md)

## Context

The first draft used `/articles/{id}-{slug}`. The owner asked for Arabic to stay Arabic (no transliteration to English) and for a path shaped like:

```text
/article/{id}/{article-title-in-arabic}
```

The same Arabic-first rule should apply to category, page, and tag slugs. Arabic slugs are percent-encoded on the wire, decoded by Next.js, and must never be translated or transliterated to Latin just to make a URL.

## Decision

Canonical article URL:

```text
/article/{id}/{slug}
```

Example (encoded on the wire as required):

```text
/article/1234/أخبار-الاقتصاد-اليوم
```

Rules:

1. **Route file:** `app/(frontend)/article/[id]/[[...slug]]/page.tsx`. `id` must match `^[0-9]+$`; it is parsed as a base-10 integer. For a published article, every non-canonical ID/slug variant - missing slug, wrong slug, extra path segments, or non-canonical ID spelling such as leading zeros - responds with a 308 redirect to the exact canonical `/article/{id}/{currentEncodedSlug}`. Only that exact canonical path renders 200. Non-numeric/malformed IDs check Redirects plugin entries, then 404.
2. **Lookup key:** `id` is the numeric Payload PostgreSQL primary key. It is assigned at creation and never changes. The slug is informative, not the lookup key.
3. **Resolution:** parse `id` as strict digits; load the article with public access (`_status = 'published'`). Missing/unpublished → check Redirects plugin entries, then 404 without revealing draft existence. Published and the requested path is not byte-identical to the canonical encoded path → permanent redirect (`Next permanentRedirect`, HTTP 308) to `/article/{id}/{currentEncodedSlug}`. Never redirect to a draft/unpublished URL.
4. **Arabic-first slug generation:** `slugifyArabic()` in `src/lib/arabic.ts`:
   - keep Arabic letters as written (do not transliterate; do not convert `ة`/`ه`, `أ`/`ا`, `ى`/`ي` — those are search-normalization rules only);
   - remove diacritics, tatweel, zero-width/bidi controls; convert Arabic-Indic digits to Western digits; lowercase Latin; replace whitespace and punctuation with `-`; collapse/trim hyphens;
   - max 100 characters; allowed segment characters: Unicode letters/numbers and `-` only; no `.`, `/`, `?`, `#`, `%`, quotes, or control characters;
   - empty result fallback `news`;
   - auto-generated on create when empty; editable by staff with article edit access; article slugs need not be unique because the ID disambiguates.
5. **Encoding:** every URL helper in `src/lib/urls.ts` encodes each path segment with `encodeURIComponent` (no encoding of `/`). Canonical, `og:url`, JSON-LD, sitemap `<loc>`, internal links, preview paths, and Cloudflare purge URLs use the same encoded path. Query strings never change the canonical URL.
6. **Slug change while published:** new canonical URL; old slug requests with the same ID return 308 to the new path. Purge **both** old and new URLs from Cloudflare. No redirect row is needed for routine article slug changes.
7. **Pending author draft:** a slug change in an author's pending draft does not change the live URL until an admin publishes; then the old URL redirects by ID to the new one and both URLs are purged.
8. **Other content types:** categories `/category/{nested/path}`, tags `/tag/{slug}`, pages `/{slug}` all use the same Arabic-first slug help and segment encoding. Slugs are globally unique for categories, pages, and tags; reserved slugs are enforced (`page` for category/tag segments; top-level `article`, `articles`, `tag`, `tags`, `category`, `search`, `trending`, etc. for pages).
9. **Fresh v1:** `/articles/...` is not a public route. If an import introduces old URLs, add Redirects plugin rows to the new `/article/...` URLs. Reserve `articles` as a top-level page slug so the old shape cannot be claimed by a page.
10. **Not transliterated:** no Latin fallback from Arabic titles. Mixed Arabic/English titles keep their Latin parts lowercased and hyphenated.

## Consequences

### Positive

- URLs show the Arabic headline in Arabic, matching the owner's requirement and the Arabic RTL product.
- Old links survive title/slug edits because the ID is the lookup key; no stored redirect rows for routine article slug changes.
- Same slug logic and URL helpers apply to categories, tags, pages, sitemaps, JSON-LD, and purge calls.
- Two path segments keep the URL readable and avoid ambiguous `id-slug` parsing.

### Negative / risks

- Arabic URLs are longer when percent-encoded in HTTP/logs and must be encoded consistently everywhere; a mismatched encoding can create duplicate cache entries or wrong purge targets.
- Next.js decodes route params; malformed percent-encoding can throw unless handled. Unit/e2e tests must cover bad encoding and extra segments.
- Slug-only external links from an older system would need explicit redirect rows (not applicable to fresh v1).
- Route path has two dynamic pieces; preview and purge path builders must match exactly. Centralize in `lib/urls.ts`.
- Slug changes while published must purge both old and new URLs; the 300-second edge TTL is the fallback.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| `/articles/{id}-{slug}` (ADR-0004 draft) | Owner requested the `/article/{id}/{slug}` shape with Arabic path. |
| `/article/{id}/{slug}` with a Latin transliterated slug | Owner explicitly wants Arabic preserved, not converted to English. |
| Slug-only `/article/{arabic-slug}` | Slug changes break links and need stored redirects; collisions; relies on exact Arabic slug matching. |
| `/article/{id}` only | Stable but loses readable Arabic keywords. |
| Query string `?slug=...` | Canonical query URLs are messier and less shareable than a clean path. |

## Verification required at build

- Unit tests for `slugifyArabic()`: Arabic preserved, diacritics/tatweel removed, punctuation to hyphens, Arabic-Indic digits to Western, mixed Arabic/English, empty/emoji fallback `news`, max length, no reserved separators.
- Unit tests for URL building/parsing: `/article/123`, `/article/123/slug`, `/article/123/قديم`, encoded Arabic, extra segments, non-numeric ID, leading zeros, malformed percent-encoding; no double slashes; canonical strips query.
- E2E: create → publish → change slug → old URL 308 to new canonical, new URL 200, internal links use new URL, both old/new purged after change, drafts/missing 404.
- Confirm Next `permanentRedirect` behind Caddy/Cloudflare preserves 308 and `Location` with Arabic percent-encoded paths; Cloudflare does not cache a stale 200 for the old path.
- Confirm encoded canonical, OG `og:url`, JSON-LD, sitemap `<loc>`, and purge target strings are byte-identical.
