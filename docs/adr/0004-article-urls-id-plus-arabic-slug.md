# ADR-0004: Article URLs use the numeric ID plus an Arabic slug

- **Status:** **Superseded for the URL path shape by [ADR-0005](0005-arabic-article-url-path.md)** (`/article/{id}/{slug}`), its "no tag pages" clause is superseded by [ADR-0007](0007-managed-hashtags-and-tag-hub.md), and its "no author pages" clause is superseded by [ADR-0009](0009-public-author-pages-and-article-video.md). The stable-ID + Arabic-slug rationale and canonical redirect rules remain the basis. Kept for history.
- **Date:** 18 Dec 2026
- **Decision owners:** Build team
- **Related docs:** [`07-seo-and-redirects.md`](../07-seo-and-redirects.md), [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md)

## Context

Arabic news article URLs need to be readable, stable, and safe when headlines change. Options:

1. **Slug only:** `/articles/{arabic-slug}`. Clean, but headlines and slugs change often. Every change needs a stored redirect; chains and slug collisions must be managed; an article cannot have two articles with the same slug. Redirect integrity becomes a content-editing dependency.
2. **ID plus slug:** `/articles/{id}-{arabic-slug}`. The numeric ID is the stable lookup key; the slug is informative and can change without breaking old links, because the route resolves by ID.
3. **UUID/ULID or numeric ID only:** `/articles/12345`. Very stable and unambiguous, but loses readable keywords in the URL.
4. **Date path plus slug:** `/news/2026/12/18/{slug}`. Readable but still slug-change/redirect sensitive and adds hierarchy that complicates category/topic changes.

Arabic slugs bring extra concerns: percent-encoding, diacritics/tatweel, normalization, and matching. Using the ID as the key avoids relying on exact slug matching to find the article.

## Decision

Canonical article URL:

```text
/articles/{id}-{slug}
```

Example: `/articles/1234-أخبار-الاقتصاد-اليوم` (encoded in HTTP/metadata as required).

Rules:

1. `id` is Payload's PostgreSQL numeric primary key, assigned at creation and never changed. It is the lookup key in the route.
2. `slug` is an Arabic-aware slug generated from the title, max 100 chars, using Unicode letters/numbers and hyphens. It is indexed but not unique; the ID disambiguates. Admin can edit it. Empty generation fallback: `news`.
3. **Route resolution:** decode the `[article]` segment; parse a leading integer ID (`^(\d+)(?:-(.*))?$`). Load the article by ID using public access (`_status = published` only). If missing/unpublished, check explicit redirects and otherwise return 404 without revealing draft existence.
4. **Canonical redirect:** if the article is published and the slug portion is missing or differs from the current canonical slug, respond with a permanent redirect (`Next permanentRedirect`, HTTP 308) to `/articles/{id}-{currentSlug}`. Old slug links keep working with one hop and no redirect rows. Search engines treat 308 as permanent. The old URL is purged from Cloudflare when the slug changes so stale cached 200 responses do not linger.
5. **Canonical/meta/JSON-LD/links** always use the current canonical URL via centralized URL helpers in `lib/urls.ts`; query strings never change it.
6. **No author pages, no tag pages** in v1; article URLs stay flat under `/articles/`.
7. **Draft/pending changes:** if an author changes the slug in a pending draft, the live canonical URL does not change until an admin publishes; then the old URL redirects by ID to the new one.
8. **Category/page URLs** are separate: categories use `/category/{nested-path}` (from category slug path), pages use `/{slug}`, with admin-managed Redirects plugin entries for changes. This ADR covers articles.

## Consequences

### Positive

- Old article links never 404 just because a headline/slug changed; no redirect rows needed for routine article slug edits.
- ID lookup is unambiguous and fast; no reliance on Arabic slug encoding exactness to find the file.
- Readable Arabic keywords remain in URLs for users and search results.
- Simple resolution logic and testable canonical redirect rule.

### Negative / risks

- URLs contain an ID and can look less "pure" than slug-only URLs.
- Slug-only URLs from an earlier system/import would need explicit redirect rows (to the ID URL) — not applicable to a fresh v1 build, but relevant for migrations.
- Route parser must reject malformed IDs safely and handle percent-encoding/decoding errors without 500s.
- Slug changes while published must purge both old and new URLs; forgetting purge leaves a cached 200 at the old path until TTL expiry (mitigated by 300s TTL).
- Duplicate slugs across articles are possible; links always include the ID, so no collision. Don't use slug-only lookups in code.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Slug-only URLs with Redirects plugin auto-rows | Higher editorial overhead and redirect-chain risk; slug collisions; relies on Arabic slug matching. |
| Numeric ID only | Stable but less readable; news SEO benefits from readable slug words. |
| Date-based path | Still slug-sensitive and adds date structure that can conflict with backdating/imports. |
| UUID | Equivalent stability to numeric ID but less readable in URL; longer. |

## Verification required at build

- Unit tests for ID segment parser (valid, missing slug, non-numeric, leading zeros, encoded Arabic, invalid percent-encoding, very long slug).
- E2E: create → publish → change slug while published → old URL returns 308 to new canonical, new URL 200, home/category links use new URL; anonymous old request after purge shows fresh redirect.
- Confirm Next `permanentRedirect` behavior behind Caddy/Cloudflare preserves Location and 308/301 semantics (Next's `permanentRedirect` returns 308; Cloudflare must not rewrite/cache it incorrectly).
- Confirm unpublished article by ID returns 404 after redirect check and never leaks content.
- Confirm Arabic URL encoding matches between `<link rel="canonical">`, OG `og:url`, JSON-LD, sitemaps, internal links, and purge calls.
