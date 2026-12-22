# Tag pages (tag hub) — removal notes

Flag: `tagPages` (depends on `tags`).

## Soft removal
1. Disable **صفحات الوسوم** in admin feature flags (valid while `tags` stays on). Save calls `purgeEverything()`.
2. Verify `/tag/{slug}` and `/tag/{slug}/page/{n}` return 404, article hashtag chips stay visible but are no longer links, tag sitemap entries and JSON-LD are omitted, search still indexes `tagsNorm`.
3. No data or schema changes happen; re-enabling restores the pages after purge.

## Hard removal
- Delete this registry entry and folder, plus route wrappers `src/app/(frontend)/tag/...` and sitemap/schema providers.
- Remove `tagPages` from the `feature-flags` global and from `validateFeatureFlagDependencies` (the `tagPages`→`tags` dependency) and `FEATURE_FLAG_KEYS`.
- No database migration is needed while `tags` remains: tag docs and `articles.tags` stay for chips/search. If `tags` is removed too, follow `src/features/tags/REMOVAL.md`.
- Purge everything after deploy; update flag tests, docs 19/20/22 and the research log.
