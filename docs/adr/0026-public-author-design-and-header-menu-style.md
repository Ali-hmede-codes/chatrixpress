# ADR-0026: Public author design and reference-style header menus

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decision owners:** Owner / builder
- **Related docs:** [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`14-testing-and-launch.md`](../14-testing-and-launch.md), [`17-checklists.md`](../17-checklists.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0025`](0025-header-categories-and-hashtag-reuse.md)

## Context

After the automatic category header and hashtag-reuse work, the owner asked for a stronger visual treatment of the public author cards/pages and for the category dropdown to follow the supplied reference: a flat white menu, a clear accent rule, separated menu rows, and a filled-down arrow next to the parent category. The initial card/banner version was then rejected by the owner as too boxed and AI-looking; the final author presentation is deliberately open, flat and editorial.

## Decision

### Public author cards and pages

- `AuthorCard` keeps its single reusable component and `grid` / `sidebar` variants, with an intentionally unboxed treatment:
  - no card border, rounded panel, tinted background, shadow, top bar or gradient;
  - plain avatar/initials, name, role text, bio, count text and an arrow CTA;
  - the grid variant stays centered and equal-height via flex/grid; the sidebar variant is borderless in the article rail.
- `/authors` is an open typographic header with eyebrow, title, description and a plain author/article count line, followed by a thin bottom rule; there is no hero box or decorative avatar cluster.
- `/author/{id}/{slug}` is an open profile header: plain avatar beside name, role, bio and count, with a thin bottom rule before the works grid. There is no gradient banner, overlapping avatar, pill badge or enclosing box.
- Homepage **كتّاب المنصة** uses the same unboxed `AuthorCard` automatically.

### Header category menu

- Replace the chevron glyph with a filled `CaretDownIcon` in the header and mobile accordion.
- Category dropdowns become flat rectangular white panels with:
  - a 3px top accent line;
  - separated rows using the site border token;
  - generous row padding and dark text.
- **المزيد** keeps its grouped two-column contents but uses the same flat panel/accent treatment.
- The arrow and accent line use the site's primary design token (currently red) rather than a hard-coded orange, so design presets and custom brand colors stay consistent. Desktop category arrows stay pointing down; mobile accordion arrows still rotate when opened.
- Existing automatic category behaviour, dropdown positions, `navOrder`, `المزيد` limit, and duplicate-link hiding from ADR-0025 are unchanged.

## Consequences

### Positive

- Author cards, `/authors`, author profiles and the article author rail share a simpler, open editorial language.
- Directory and profile pages keep the same public author fields and links without heavy chrome.
- Header dropdowns visually match the reference layout: flat panel, accent line, separated rows and triangle arrow.
- No schema, API, SEO, or access changes.

### Negative / risks

- The unboxed author layout uses less decoration, so visual separation relies on whitespace and typography rather than card borders.
- The header arrow/accent follows the site primary color, not the reference's orange; changing brand colors changes the menu accent.
- The mobile profile stacks the avatar above the profile text; the decorative hero artwork was removed entirely.

## Verification

- Chrome/CDP at 1600px: `/authors` showed the open header, three equal-height unboxed cards (256px), plain count/role text and CTA arrows; the profile header measured 248px high with a plain avatar and no banner; the article rail showed the borderless compact card; the homepage **كتّاب المنصة** section used the same cards.
- Mobile at 390px: both `/authors` and the author profile had `scrollWidth === innerWidth === 390`; cards stacked one column.
- Header menu check: hovering **أخبار** exposed three temporary children (`سياسة`, `اقتصاد`, `تقارير`); the panel had a 3px primary top border, 0px radius and row separators. The test children were removed afterwards and the header returned to six categories.
- Typecheck, production build/restart, **211 unit tests** and **35 integration tests** pass.
- Screenshots: [`frontend-2026-12-22-authors/authors.png`](../assets/frontend-2026-12-22-authors/authors.png), [`authors-mobile.png`](../assets/frontend-2026-12-22-authors/authors-mobile.png), [`author-profile.png`](../assets/frontend-2026-12-22-authors/author-profile.png), [`author-profile-mobile.png`](../assets/frontend-2026-12-22-authors/author-profile-mobile.png), [`article-author-rail.png`](../assets/frontend-2026-12-22-authors/article-author-rail.png), [`home-authors-section.png`](../assets/frontend-2026-12-22-authors/home-authors-section.png), [`header-dropdown-multi.png`](../assets/frontend-2026-12-22-header-dropdown/header-dropdown-multi.png), and [`header-dropdown.png`](../assets/frontend-2026-12-22-header-dropdown/header-dropdown.png).
