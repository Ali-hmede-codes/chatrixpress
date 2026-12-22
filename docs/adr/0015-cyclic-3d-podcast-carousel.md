# ADR-0015: Cyclic 3D coverflow podcast carousel

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amends ADR-0011 decision 6; amended by ADR-0016 (podcast slide source)
- **Related docs:** [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0011`](0011-homepage-section-designs.md)

## Context

The original design-6 podcast carousel used a horizontal scroll-snap track. The owner supplied a new reference and asked for a 3D carousel that cycles: the selected article appears in the middle, the old center moves to the left, the next article appears on the right, and the carousel loops. They also asked for modern square smooth-edged previous/next buttons placed on the left and right of the middle article. The active article must be clearly lit; the side articles must be visually off/dimmed.

## Decision

1. Replace the scroll-snap track with an absolute-positioned coverflow stage. The active slide is centered at full opacity; the previous and next slides sit rotated in 3D to the left and right at reduced opacity/scale; other slides are hidden from sight and accessibility. CSS transitions animate changes; no autoplay.
2. Make navigation cyclic with modulo wrapping. The left button is previous and the right button is next. On next, the old center moves left, the right slide becomes center, and the following slide appears on the right; previous reverses this. Buttons always remain available when more than one slide exists.
3. Place modern square buttons with rounded corners beside the active card. Use the existing icon set and theme tokens. On narrow screens the buttons move to the carousel edges so they remain usable.
4. Start on the latest slide. Keep side slides as normal article links; hidden slides receive `aria-hidden` and `tabIndex={-1}`. Reduced-motion preferences disable the transition via the global rule.
5. Podcast slides come only from the selected category and its descendants (amended by ADR-0016). There is no cross-category filler; when fewer than three posts exist, the available slides render.
6. Do not add audio upload, an audio player, autoplay, or extra script dependencies. The design remains article covers/links.

## Consequences

### Positive

- The podcast section now matches the requested 3D coverflow behavior and cycles indefinitely.
- The active article is visually clear and the side articles are clearly secondary.
- Previous/next controls are adjacent to the center card, larger, square and easier to identify.
- The carousel remains manual-only and keyboard accessible.

### Negative / risks

- The component now positions all slides absolutely, so future slide markup must keep a consistent aspect ratio; hidden slides are still in the DOM.
- When the selected category has fewer than three posts, the coverflow shows fewer than three slides. Editors need to add more posts (or use a parent category with subcategories) to fill the side slots.
- 3D transforms and overlapping cards need Chrome/mobile verification when card sizes change.
- Podcasts still present articles as cover cards, not audio episodes.

## Verification required

- Chrome/CDP at 1440 and 390: active card centered, side cards rotated/dimmed, square buttons flank the active card, no horizontal page overflow.
- Repeated next clicks: old center becomes previous/left, new center appears, next enters right, and the sequence wraps back to the first slide.
- Integration HTML check asserts the stage, active class, and at least three article cards.
- `npm run typecheck`, unit tests, integration tests, and production build.

## Rollback / exit plan

The change is confined to the podcast carousel component and its CSS. If the owner prefers the previous scroll-snap carousel, restore the previous `PodcastCarousel.tsx` and podcast CSS block; no schema or migration is involved.
