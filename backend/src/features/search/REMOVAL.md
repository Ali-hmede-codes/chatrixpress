# Search — removal notes

Flag: `search` (default on).

## Soft removal
Disable **البحث في الموقع** in `feature-flags`. `/search` returns 404; the
header search button and public search links disappear; SearchAction is
omitted from the WebSite JSON-LD; sitemaps are unaffected (search is never
listed). The `search` collection and indexing hooks remain for re-enabling.

## Hard removal
- Delete `src/features/search/` and its registry entry; remove the `search`
  flag from `feature-flags`, flags helpers, and `FeatureKey`.
- Remove the search plugin and `/search` route wrapper.
- Migration: drop the `search` collection tables after backup.
- Remove `tagsNorm` mapping from tag resync if hashtags remain.
- Purge everything after deploy.
