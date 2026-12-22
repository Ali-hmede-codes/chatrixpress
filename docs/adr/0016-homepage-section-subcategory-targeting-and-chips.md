# ADR-0016: Homepage section subcategory targeting and chip visibility

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amends ADR-0011 and the podcast slide-source decision in ADR-0015
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0011`](0011-homepage-section-designs.md), [`ADR-0015`](0015-cyclic-3d-podcast-carousel.md)

## Context

The owner asked for two related capabilities: a homepage section should be able to target only a child category of a parent category, and editors should choose per section whether visitors see the immediate subcategories as navigation chips. The podcast design also showed an unrelated article from another category because a previous fallback filled missing slides with the latest site article. A category section must stay within its chosen category hierarchy.

## Decision

1. The existing `homepage.sections[].category` relationship accepts any category, including a child category. The article query is the selected category and its descendants; it never includes the parent, siblings, or unrelated categories.
2. Add `showSubcategories` (checkbox, default true) to each homepage section row. When enabled, immediate child categories appear as chips after the active main-category chip. When disabled, child chips are hidden. If the section category is itself a child category with no children of its own, its sibling subcategories under the same parent are used as navigation chips. Editors can therefore decide per section whether visitors can jump to other subcategories.
3. Build the chip row in one shared helper used by every section design. The active chip is the selected category. Designs without base chips show the row only when at least one child/sibling chip is visible. The video and podcast designs always show their main chip and use `كل الفيديوهات` / `كل البودكاست` when no child chips are visible, so those designs retain a useful "all" link even with the toggle off.
4. Remove the cross-category podcast slide fallback. Podcast slides now come only from the selected category and its descendants. When fewer than three posts exist, only the available slides render; unrelated categories are never used to fill the 3D carousel.
5. Child-category chips link to their normal category pages. No new client filtering or page-builder behavior is introduced.

## Consequences

### Positive

- A homepage section can focus on a single subcategory without mixing in parent or unrelated articles.
- Editors control subcategory navigation per section.
- The podcast section no longer shows an unrelated article when the chosen category has only a few posts.
- Chip behavior is consistent across card, video, podcast and other section designs.

### Negative / risks

- With only two posts in a category, the podcast carousel shows two available slides instead of fabricating a third. Editors need to add a third post or child categories to fill the composition.
- Showing all immediate children can add many chips; the row wraps and editors can disable the toggle.
- Existing rows default to showing child chips; a section gets the shared row by default. This is an intentional visible change with only categories that already have children (currently أخبار → سياسة).
- Migration `20261220_182044_add_section_subcategories_and_custom_colors` adds the boolean column with default true.

## Verification required

- Unit tests for chip construction: main category + children when enabled, hidden children with video/podcast fallbacks, no row for other designs, and no fallback when children exist.
- Chrome/CDP: news section shows أخبار + سياسة; turning `showSubcategories` off removes the child chip; a section set to سياسة shows only that child category's articles; a podcast section using أخبار shows the سياسة chip; 1440/390 still have no horizontal overflow.
- Integration/typecheck/unit/build must pass.

## Rollback / exit plan

Set `showSubcategories` false per section to hide children, or revert the field in a later migration. Restoring the removed cross-category podcast filler would require a new decision and code change; no content migration is involved.
