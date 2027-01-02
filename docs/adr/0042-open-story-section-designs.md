# ADR-0042: Ten open story designs for homepage sections

- **Status:** Accepted
- **Date:** 2 Jan 2027
- **Related docs:** amends [ADR-0011](0011-homepage-section-designs.md); [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md) §2.5

## Context

The owner likes the homepage of aljazeera.net and asked for its section designs as choices in the admin, as ideas and not as a copy. Its 14 sections were compared with the seven designs the site had. Ten shapes were missing.

## Decision

1. Ten new values for `homepage.sections[].layout`: `storyCards`, `storySlider`, `cardSlider`, `specialFile`, `opinion`, `storyRows`, `longReads`, `videoStage`, `numberedList`, `newsGrid`. Each sets its own article count, like the ADR-0011 designs.
2. They share a few parts in `StoryDesigns.tsx`: one **open story** (picture beside its title, summary and button) and a group of small stories. The small stories reuse `MediaCard`, `MediaRow` and `TrendingRow`.
3. One client component, `CardSlider`, is used for every sliding row. It uses the browser's own scrolling, adds arrows and dots, and never moves by itself.
4. Dark and tinted bands redefine the colour tokens on the section. The page's own colours stay available as `--page-bg`, `--page-text`, `--page-primary` and `--page-accent`. No colour is fixed, except white text and shading over the brand colour on the `specialFile` banner.
5. **An opinion section for any category.** The homepage settings have a second row of category buttons, «أضف قسم مقالات رأي». One tap adds a section with the `opinion` design and the title «مقالات رأي», also for a category that already has a news section. Two new fields support it:
   - `sections[].title`: the admin's own heading, for every design. Empty shows the category's name.
   - `sections[].opinionOnly`: shows only articles whose type is «رأي». Used only by the `opinion` design.
6. Articles of another type in an opinion section say «بقلم», never «رأي» or «مقال رأي بقلم».

## Left out

- **Match scores** in the sports section: they need a paid data service. `storyRows` has the same shape without them.
- **The app download banner:** there is no app.
- **A picture for the `specialFile` banner:** categories have no image, so the banner uses the brand colour.

## Consequences

- A new design needs: a key and texts in `layouts.ts`, a body in `SectionDesign.tsx`, a drawing in `LayoutSketch.tsx` (a unit test checks this), its moving parts in `HomeMotion.tsx`, and a migration.
- Public pages cannot read staff accounts, so an article's `author` is only an id there. Writer pictures and profiles come from `findStaffBylines`.
- The dark band expects a light page. All presets are light.
- Migration `20270102_110318_homepage_open_story_designs` only adds values. Undoing it sets sections with a new design back to `cards`. Migration `20270102_112214_homepage_section_title` adds the two fields.
