# Tags feature slice — removal notes

Flag: `tags` (public chips / tag data on site). Related flag: `tagPages` owns public tag hubs.

## Soft removal
1. In admin, disable **صفحات الوسوم** (`tagPages`) first if on.
2. Disable **الوسوم والكلمات المفتاحية** (`tags`). Saves call `purgeEverything()`.
3. Verify `/tag/...` returns 404, article chips are hidden, sitemaps/schema omit tags; article `tags` relation and tags collection remain intact.

## Hard removal (code + schema, needs backup + migration + owner sign-off)
- Remove this registry entry/imports and delete `src/features/tags/`.
- Remove `articleTags` from the articles `articleFields` slot; delete `/tag/...` route wrappers (`src/features/tag-pages/`).
- Remove `Tags` collection registration and the search `beforeSync` tag mapping + `tagsNorm` field (`src/features/search/`).
- Remove `tags`/`tagPages` flags from `feature-flags` global and dependency validation (`src/lib/flags.ts`).
- Generate an additive-first migration: drop the `articles_rels` tag rows/columns, then `tags` table + `tag_key`/`tag_slug` indexes; back up DB + media and test restore on a copy first.
- Remove `tagsNorm` from search overrides and run a full search reindex; purge everything after deploy.
- Remove/rewrite tests referencing tags (`tests/unit/tag-key.test.ts`, TAG-01..13, search tag tests) and add a regression test that `/tag/x` 404s.
- Update `docs/04-data-model.md`, `docs/05-permissions.md`, `docs/19-modular-features-and-removal.md`, `docs/20-hashtags-and-keywords.md`, research log, and checklists.
