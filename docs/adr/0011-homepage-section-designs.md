# ADR-0011: Selectable homepage section design layouts

- **Status:** Accepted
- **Date:** 2026-12-19
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amended by ADR-0015 (3D cyclic podcast carousel) and ADR-0016 (subcategory targeting and chip visibility) and [ADR-0042](0042-open-story-section-designs.md) (ten more designs)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md)

## Context

The owner supplied six Arabic news-site section references (heavy image cards, mixed news/video grids, translated-press rows with side panels, a video mosaic, a documentaries feature/list, and a podcast carousel) and asked to make each one usable on the website as its own design.

Before this decision, the homepage `sections` array had one presentation: an adaptive grid of article cards. Design settings covered global tokens and the header/card treatments, not section shapes. Building a general page builder or arbitrary CSS editor would contradict the bounded design system in ADR-0008 and add large admin/security surface.

## Decision

1. Add `layout` to each `homepage.sections` row as a required allowlisted select, defaulting to `cards` (the existing grid). The new keys are `featureListCards`, `mixedMedia`, `pressPanels`, `videoMosaic`, `documentary`, and `podcastCarousel`; each maps one-to-one to an owner reference and has its own registry entry in `src/features/homepage-sections/layouts.ts`.
2. Keep the existing section data source: each row still references a category and fetches published articles from that category and its descendants. New designs own a fixed article count (`autoItems`: 8/8/6/5/4/5 for the six references) and the server ignores their stored `limit`; the admin count field is shown only for `cards`, which keeps its manual 2–8 range. Empty sections are still skipped.
3. Add optional `sideCategoryOne` / `sideCategoryTwo` relationships, visible only for `pressPanels`. If omitted, the first two child categories are used. Side panels with no published articles are omitted.
4. Derive all styling from the existing design tokens and public theme CSS. No arbitrary CSS/HTML, per-reference colors, or new script dependencies are allowed. Section chips are built by the shared helper (amended by ADR-0016): the selected category is active and immediate child categories can be shown or hidden per section; `videoMosaic` and `podcastCarousel` keep their category "all" links when no child chips are visible.
5. The play badge appears only for articles where `articleHasVideo()` is true — an article-level uploaded/URL video or an inline `videoEmbed` block in the Lexical content — and is a non-interactive marker (it does not open a player or intercept the card link). The card image/title opens the article normally; playback happens there through the existing click-to-play article video player. Video layouts still render article cards without a play badge when no video exists, and no video/iframe is loaded on the homepage.
6. The podcast design is the only client-side carousel. It is manual-only (no autoplay), now a cyclic 3D coverflow with square previous/next buttons flanking the active card (see ADR-0015), and honors `prefers-reduced-motion`. All other designs are server-rendered.
7. Add the schema additively with migration `20261219_120124_add_homepage_section_designs`; existing rows backfill to `cards`.

## Consequences

### Positive

- The owner can choose one of six distinct section layouts from **الصفحة الرئيسية → أقسام التصنيفات → تصميم القسم** without code changes.
- The default homepage remains unchanged; the change is additive and reversible.
- Each design works with existing categories/articles/media, so no new content collection is required.
- Runtime behavior remains mostly server-rendered; video playback still happens on the article page through the existing privacy-enhanced player.

### Negative / risks

- `pressPanels` can issue up to two extra published-article queries per homepage render. It only runs when the layout is selected.
- The `layout` enum and side-category columns must be applied through the migrator on deploy; dev push and committed migrations must not be mixed on the same database.
- A podcast design currently presents article covers/links; it does not add audio upload or an audio player.
- Child category chips are navigation links, not client-side filters that reload only the section.

### Follow-up / mitigation

- Keep `cards` as the default and test all six layouts with the seeded fixtures after content changes.
- If the owner wants selectable designs on category pages or static pages, introduce that as a separate allowlisted layout contract rather than reusing this homepage-only field blindly.
- Audio/podcast uploads would be a separate feature decision with storage and player requirements.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Add a general drag-and-drop page builder with arbitrary section blocks | Out of scope, contradicting the bounded design system; large admin/security/test surface. |
| Add six global color/style presets only | The references differ in section composition, not just colors; global tokens cannot express the layouts. |
| Create six separate global section arrays / new content types | Duplicates the existing category-section model and requires editors to manage parallel content. |
| Make the podcast carousel auto-playing | Auto-moving carousels were explicitly restricted in the project; manual controls keep the page accessible. |

## Verification required

- Unit tests: layout registry/defaults/automatic article counts and section timestamp formatting.
- HTTP integration: update the homepage to select all six layouts, assert their markup, restore the original sections.
- Chrome/CDP at 1440 and 390: no horizontal overflow; the podcast carousel centres its active slide; play icons appear only with video data; feature cards remain visible on mobile.
- Fresh-database migration run of all migrations, including `20261219_120124_add_homepage_section_designs`.

## Rollback / exit plan

The layout/default behavior is additive. To remove it, stop using the new keys and create a reviewed migration dropping the `layout`, `side_category_one_id`, and `side_category_two_id` columns and the `enum_homepage_sections_layout` type; the existing `cards` rendering remains. A pre-deploy backup is required for destructive rollback, and object/HTML caches should be purged after deploy.
