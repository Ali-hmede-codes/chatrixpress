# Reading time — removal notes

Flag: `readingTime` (default on).

## Soft removal
Disable **زمن القراءة** in `feature-flags`. The article meta line hides; the
helper and its tests stay in the codebase (no schema, no data).

## Hard removal
- Delete `src/features/reading-time/` and this registry entry; remove the
  `readingTime` flag from `feature-flags`, `FEATURE_FLAG_KEYS`/labels/defaults,
  and `FeatureKey`.
- Remove the article meta slot reference and tests.
- No database migration, no data loss. Purge everything after deploy (flag
  save already purges).
