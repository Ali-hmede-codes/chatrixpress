# Trending — removal notes

Flag: `trending`; `/trending` page and sitemap/schema provider are owned by `trendingPage` (depends on `trending`).

## Soft removal
1. Disable **صفحة رائج الآن** (`trendingPage`) first if it is on.
2. Disable **رائج الآن** (`trending`): homepage section and `/trending` disappear; save calls `purgeEverything()`.
3. Data (`trending`, `trendingUntil`, homepage `showTrending`/`trendingMode`/`trendingStories`) stays in the schema; turning it back on restores behavior after purge.

## Hard removal (needs backup + migration + owner sign-off)
- Delete this registry entry/folder; remove `trendingFields` from the articles `articleFields` slot.
- Remove `showTrending`/`trendingMode`/`trendingStories` from the homepage global and `trending`/`trendingPage` from `feature-flags` and dependency validation.
- If `trendingPage` is removed too, delete `src/features/trending-page/` and route wrappers `/trending`, `/trending/page/[n]`.
- Migration: drop `articles.trending`, `articles.trending_until`, and the trending compound indexes; drop homepage columns and `enum_homepage_trending_mode` if removed. Take a pre-deploy dump and recent restic snapshot; test restore on a copy.
- Remove tests referencing trending and add a regression test that `/trending` 404s; purge everything; update docs 04/19/21/22 and research log.
