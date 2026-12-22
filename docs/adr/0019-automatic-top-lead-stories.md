# ADR-0019: Automatic top lead stories from the newest articles

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amends ADR-0012 (the top-lead content selection is now automatic)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0012`](0012-homepage-top-lead-list.md)

## Context

The owner asked that the first homepage block on the right of the "على مدار الساعة" ticker, currently fed by the admin fields **الخبر الرئيسي** (`mainStory`) and **الأخبار الثانوية** (`secondaryStories`), stop being manually controlled. It must automatically show the newest published articles from **all categories**.

Previously the top lead used those manual article relationships, then fell back to a featured article and newest fill. That meant old pinned stories could stay in the lead while newer articles were published.

## Decision

1. Remove the `mainStory` and `secondaryStories` fields from the homepage global admin, seed data, and API type. Migration `20261220_194827_remove_homepage_manual_top_stories` drops `homepage.main_story_id` and deletes the obsolete `secondaryStories` relationship rows.
2. Build the top lead every render from the newest published articles across all categories, sorted by `publishedAt` descending, capped at 8 articles. The first article is the large feature, the next three are side rows, and the final four are cards.
3. Add a shared, unit-tested selection helper (`src/features/homepage-top/lead.ts`):
   - main = newest published article, skipping an active breaking article for the lead slot so it is not repeated against the ticker highlight; if every candidate is breaking, use the newest anyway;
   - secondary = the next newest articles, excluding the main story and active breaking IDs;
   - top list = main + secondary + newest fill, de-duplicated, capped at 8.
4. Keep `topLayout`, `showBreaking`, `trendingStories`, `showTrending`, and category sections unchanged. Only the lead article selection stops being manual. Article `featured` no longer influences the top main story; it remains available for search priority and editorial labels elsewhere.
5. Preserve the existing 24-hour breaking window behavior on the ticker and the no-duplicate-breaking rule for the main/secondary slots.

## Consequences

### Positive

- The homepage top lead always shows fresh articles from every category, without requiring an editor to update pins.
- Editors cannot accidentally leave old stories at the top after newer posts are published.
- Admin homepage settings are simpler and no longer expose the two misleading manual selects.
- Homepage rendering no longer performs the previous featured-article fallback query.

### Negative / risks

- The lead can no longer be editorial-pinned to a specific older article.
- The top feature can differ from the literal newest article when the newest is an active breaking story; this is intentional to avoid duplicating the ticker's breaking highlight.
- Removing the fields is a schema change; production must apply migration `20261220_194827_remove_homepage_manual_top_stories` before serving the new code.

## Rollback / exit plan

Re-add the fields and their relationships in a later migration, restore the manual pinning logic in the homepage query, and re-expose the admin fields. The current automatic selection can remain as the fallback when fields are empty.

## Verification

- Unit tests for automatic lead selection, breaking avoidance, 8-item fill and empty states.
- HTTP integration tests assert the removed fields are absent from the homepage global API and that the classic/lead-list homepage still renders.
- Fresh database run of all 13 migrations.
- Typecheck, 207 unit tests, 34 integration tests, production build, and browser/CDP check that the feature, rows, and cards follow the newest published order.
