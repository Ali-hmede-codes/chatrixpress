# Share buttons — removal notes

Flag: `shareButtons` (default on).

## Soft removal
Disable **أزرار المشاركة** in `feature-flags`. The article share row hides;
no other schema/behavior changes.

## Hard removal
- Delete `src/features/share-buttons/` and its registry entry; remove the
  `shareButtons` flag from `feature-flags`, `FEATURE_FLAG_KEYS`/labels/defaults,
  and `FeatureKey`.
- Remove the article share slot reference and tests.
- No database migration. Purge everything after deploy.
