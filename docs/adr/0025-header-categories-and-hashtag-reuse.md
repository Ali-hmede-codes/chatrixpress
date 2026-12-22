# ADR-0025: Automatic header categories and existing-hashtag reuse

- **Status:** Accepted
- **Date:** 2026-12-22
- **Update:** The category-menu visual treatment was later refined in [`ADR-0026`](0026-public-author-design-and-header-menu-style.md); the behaviour, settings, and data rules in this ADR remain current.
- **Decision owners:** Owner / builder
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`14-testing-and-launch.md`](../14-testing-and-launch.md), [`17-checklists.md`](../17-checklists.md), [`18-research-log.md`](../18-research-log.md), [`20-hashtags-and-keywords.md`](../20-hashtags-and-keywords.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0010`](0010-simplified-editor-and-uploaded-video.md)

## Context

The owner reported two related editor/navigation problems:

- Adding **الوسوم (#)** could create a new tag instead of reusing an already-created tag, especially when the typed value matched an existing tag alias. The editor offered no suggestions to show editors which tags already existed.
- The header navigation was fully manual, so new categories did not appear automatically. The owner asked for category links with parent/child dropdowns, a maximum of eight top-level categories, the remaining categories inside a **المزيد** dropdown, a responsive design on desktop and mobile, and admin control over positions.

## Decision

### Hashtag reuse and suggestions

1. Extend `GET /api/hashtags`:
   - `ids=...` keeps resolving selected tags for chips.
   - `q=...` searches existing tags by title, normalized key, and aliases; exact key/alias matches sort first.
2. `POST /api/hashtags` resolves an existing tag by normalized key first, then by normalized alias, before creating anything. The previous unique-key/concurrency fallback remains.
3. The article hashtag field shows a debounced suggestion panel while typing:
   - existing tags are labelled **موجود**, already-selected suggestions **مضاف**;
   - selecting a suggestion adds its id directly without a create request;
   - no match shows a clear prompt to press Enter / **إضافة** to create a new tag.
4. Remove the old blur auto-add behavior; tags are added by Enter, the button, a suggestion click, or delimiter input. This prevents an accidental create when the editor is just leaving the field.
5. No schema change is needed for hashtags.

### Automatic category navigation

1. Add two header global fields:
   - `showCategories` (default `true`) turns automatic category links on/off;
   - `categoriesPosition` (`after` default, `before`, `only`) controls whether the automatic category group sits after manual links, before them, or replaces them.
2. Add `navOrder` (number, sidebar) to Categories. Lower values sort first, with creation time as the fallback; the same order applies to child categories.
3. Build top-level category links automatically from the categories collection:
   - show at most **8** top-level categories;
   - extra top-level categories go into a **المزيد** group;
   - children are included recursively in dropdown/accordion groups.
4. Keep the existing manual **روابط إضافية** array. When automatic categories are enabled, manual links whose normalized path matches an automatic category path are hidden on the frontend, so category links are not duplicated. The manual rows remain stored as a fallback if automatic categories are turned off.
5. Frontend:
   - desktop category parents open a hover/focus-within dropdown with child links;
   - **المزيد** is a `details` disclosure with a two-column "تصنيفات أخرى" panel;
   - mobile uses the existing full-screen menu with nested `details` accordions; a parent category group includes a **كل {label}** link to the parent page plus its children;
   - header layout allows wrapping instead of overflowing when many categories and manual links are present, and the brand no longer shrinks/truncates.
6. Add pure helpers in `src/lib/header-nav.ts` for tree building, ordering, path normalization, and header-link merging so the behaviour is unit tested.

Schema migration: `20261222_124445_add_header_categories_and_nav_order` adds `categories.nav_order`, `header.show_categories`, `header.categories_position`, and the `enum_header_categories_position` enum. Defaults preserve existing header behaviour (`true` / `after`), while automatic categories are enabled immediately.

Because category changes now change site-wide header navigation, the category after-change/after-delete hooks call `purgeEverything()` instead of the narrower home/category/sitemap target list.

## Consequences

### Positive

- Typing a tag shows existing tags and reuses exact keys/aliases; no duplicate creation when a match exists.
- New categories appear in the header without editing navigation by hand; child categories are accessible from parent dropdowns.
- Category changes clear all cached public HTML immediately, matching the global nature of the header menu.
- The owner controls category order through each category's **ترتيب الظهور في الترويسة** field and the category group position through Header settings.
- Desktop and mobile both show the same hierarchy, including **المزيد** beyond eight top-level categories.
- Existing manual non-category links (home, about, contact, trending) remain available.

### Negative / risks

- Historical duplicate tags (for example a tag whose title duplicates another tag's alias) are not merged automatically; suggestions let the editor choose the intended one. Merge existing duplicates separately if desired.
- Manual category links left in the stored header are hidden while automatic categories are on; turning categories off makes them visible again.
- At narrow desktop widths with many categories and manual links, the navigation can wrap to a second row rather than shrink or overflow.
- Native `details` for **المزيد** stays open until its summary is clicked again; clicking outside does not close it.
- Hashtag suggestions add an authenticated, debounced search request while typing.

## Verification

- API: `GET /api/hashtags?q=اقتصاد` returned both existing matches; `GET /api/hashtags?q=الاقتصاد الوطني` and `POST /api/hashtags` with that alias reused tag **الاقتصاد** and kept the tag count unchanged (8 before/after).
- Unit tests cover category ordering, child order, the eight-item cap + **المزيد**, duplicate manual-link removal, and `showCategories` / `categoriesPosition` merging.
- Chrome/CDP on the homepage:
  - nine top-level links at 1600px with **أخبار** exposing **سياسة** on hover;
  - no horizontal overflow at 1600, 1440, 1280, 1100, 1024, 960, 900, 768, and 390px;
  - mobile `أخبار` accordion exposed **كل أخبار** and **سياسة**;
  - with five temporary extra top-level categories, **المزيد** appeared with the extra categories and a child category, then disappeared after cleanup;
  - brand text remained fully visible (`أثر LINE`) when the extra categories made the nav crowded.
- Admin checks confirmed the Header show-categories switch and position select, plus the Category **ترتيب الظهور في الترويسة** field.
- Category hooks now call `purgeEverything()` on create/update/delete; docs 02, 04, 09, 14 and 17 were updated to match the site-wide header dependency.
- Final checks: typecheck, **211 unit tests**, **35 integration tests**, production build/restart, and all **14 migrations** applied cleanly to a fresh temporary PostgreSQL database.
- Screenshots: [`header-1600.png`](../assets/frontend-2026-12-22-header-categories/header-1600.png), [`header-more-open.png`](../assets/frontend-2026-12-22-header-categories/header-more-open.png), [`header-mobile-news-open.png`](../assets/frontend-2026-12-22-header-categories/header-mobile-news-open.png), [`hashtag-suggestions.png`](../assets/admin-2026-12-22-hashtag-suggestions/hashtag-suggestions.png), [`hashtag-picked.png`](../assets/admin-2026-12-22-hashtag-suggestions/hashtag-picked.png), [`header-admin.png`](../assets/admin-2026-12-22-hashtag-suggestions/header-admin.png), and [`category-admin.png`](../assets/admin-2026-12-22-hashtag-suggestions/category-admin.png).
