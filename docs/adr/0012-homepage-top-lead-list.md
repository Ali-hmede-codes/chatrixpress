# ADR-0012: Homepage top layout (main story + أخبار أخرى + cards)

- **Status:** Accepted; amended by ADR-0019
- **Date:** 2026-12-19
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** none (builds on ADR-0011); amended by ADR-0019 (top lead stories are automatic)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0011`](0011-homepage-section-designs.md)

## Context

The owner asked for the first big article and the "أخبار أخرى" area at the top of the homepage to use the same composition as the supplied reference and section design 1: a large feature on the right, three side rows on the left, and four cards below.

The existing top was a separate main hero (`LeadStory`) with a left "على مدار الساعة" ticker rail, followed by a two-column "أخبار أخرى" strip. Section design 1 already existed for category sections, but the homepage top was not controlled by a layout field.

## Decision

1. Add a required `homepage.topLayout` allowlisted select with two values: `leadListCards` (new default) and `classic`.
2. Use newest published articles from all categories, de-duplicated and capped at 8 articles. The top component renders article 1 as the large feature, articles 2–4 as side rows, and articles 5–8 as bottom cards. (Originally this used `mainStory`, `secondaryStories`, and newest fill; ADR-0019 made the selection automatic and removed the manual fields.)
3. Reuse the `OverlayCard`, `MediaRow`, and `MediaCard` primitives and design-1 classes rather than a new renderer. The top feature gets the LCP `priority` image and an H2 title. The three side rows use a compact gap and are top-aligned; on desktop the feature height is driven by the stacked side rows so both end together. There is no visible section heading, matching the supplied reference.
4. Keep the prior top arrangement available as `classic` (main hero + ticker rail + "أخبار أخرى" strip). The animated breaking bar above the top remains in both modes.
5. Do not add a new data source, client player, or page builder. Video play badges remain non-interactive markers and cards still navigate to the article; no video is loaded on the homepage.
6. Add the schema field additively with migration `20261219_134729_add_homepage_top_layout` (enum default `leadListCards`). The generated migration also aligns `homepage_sections.limit` nullability with the conditional count field introduced earlier.

## Consequences

### Positive

- The top of the homepage now matches the owner's reference without introducing a new renderer or arbitrary layout system.
- The prior hero, ticker rail, and "أخبار أخرى" strip remain one select away in admin.
- Editors control the composition layout through `topLayout`; the lead articles themselves are automatic.
- The new top reuses proven section primitives, so visual tokens, video indicators, and navigation behavior stay consistent.

### Negative / risks

- The new default replaces the visible left ticker rail and separate "أخبار أخرى" heading; owners who want them must select `classic`.
- The top components rely on enough published articles; with fewer than 8, the shape renders with fewer rows/cards.
- Article duplication between the top and category sections remains possible if the same article is also in a category section.
- The homepage DB schema changes; production deployment must apply the new migration before using the new top view.

## Verification required

- Unit test for top-layout normalization/default.
- HTTP integration test toggling `classic` and `leadListCards` and restoring the original homepage.
- Chrome/CDP at 1440 and 390: three side rows, four bottom cards, main feature title, no horizontal overflow, no video/dialog loaded on the homepage.
- Fresh-database migration run of all ten migrations (the later quick-news globals and ticker-page merge are covered by ADR-0013 and ADR-0014).

## Follow-ups

- Add a visible top heading or ticker placement option only if the owner asks.
- Consider refactoring the repeated design-1 layout markup if a third consumer appears.
