# Breaking news markers — removal notes

Flag: `breaking` (default on).

## Soft removal
Disable **الأخبار العاجلة** in `feature-flags`. The breaking markers in the
homepage "على مدار الساعة" ticker disappear; the `breaking` article field and
its data stay in admin. The ticker itself remains as the latest-news feed.

## Hard removal
- Delete `src/features/breaking/` and its registry entry; remove the
  `breaking` flag from `feature-flags`, flags helpers, and `FeatureKey`.
- Remove the `breakingFields` slot registration from `articles`.
- Remove homepage breaking markers in the ticker and related tests.
- Migration: drop `articles.breaking` (and any index on it) after backup.
- Purge everything after deploy.
