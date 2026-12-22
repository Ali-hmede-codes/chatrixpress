# Related articles — removal notes

Flag: `relatedArticles` (default on).

## Soft removal
Disable **المقالات ذات الصلة** in `feature-flags`. The related block hides and
related queries are skipped. Related articles are automatic (same category,
shared tags, recency); the legacy hidden `relatedArticles` relation and its
data stay in place but are not read or writable.

## Hard removal
- Delete `src/features/related-articles/` and its registry entry; remove the
  flag from `feature-flags`, flags helpers, and `FeatureKey`.
- Remove the hidden legacy `relatedArticlesFields` slot and article hook
  validation (the automatic helper lives in `lib/rank.ts` / `lib/related.ts`).
- Remove the public related block.
- Migration: drop the `articles` relationship rows for `relatedArticles` and
  the field column after backup.
- Purge everything after deploy.
