# ADR-0013: Restored ticker and manual breaking/ticker headlines

- **Status:** Accepted
- **Date:** 2026-12-19
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** the separate ticker page is superseded by ADR-0014 (builds on ADR-0011 and ADR-0012)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0012`](0012-homepage-top-lead-list.md)

## Context

The new `leadListCards` top layout (ADR-0012) replaced the old hero/ticker column, so the familiar "على مدار الساعة" ticker disappeared. The owner asked for it back and also wanted admin pages for the ticker and breaking-news sections so editors can publish short breaking headlines without creating a full article.

The new top's left side is already occupied by three "أخبار أخرى" rows, so the old left-side ticker rail cannot coexist with the reference top composition. Quick breaking headlines also need a data model that does not change the article workflow.

## Decision

1. Restore "على مدار الساعة" in `leadListCards` mode as a transparent **left rail beside the top block on desktop** (above 1100px), showing up to five rows in the rail so its height matches the top design. On smaller screens it stacks below the top block. In `classic` mode, the original left rail remains.
2. Add two admin-only globals:
   - `news-ticker`, label **على مدار الساعة**: an ordered `items` array of `headline` (required) and optional `url` (site-relative or `https://`).
   - `breaking-news`, label **الأخبار العاجلة**: the same array shape for quick breaking rows.
   No article is required for either kind of row.
3. Render manual breaking rows in the animated top bar and ticker with the red "عاجل" marker; render manual ticker rows at the top of the ticker. Article-derived latest/breaking rows follow. Empty manual arrays preserve current article-driven behavior.
4. Manual breaking rows respect the `breaking` feature flag and `homepage.showBreaking`; manual ticker rows always show. Both globals are admin-only for update, public-read, hidden from authors, and purge `/` after save.
5. Reuse the existing `NewsTicker`/`NewsTickerBar` components with manual-row support; no new client JS and no new article fields/collections. Links are validated on save and re-checked at render; rows without a link render as plain text.
6. Add migration `20261219_142213_add_quick_news_globals` for the two globals/tables.

## Consequences

### Positive

- The owner gets "على مدار الساعة" back without abandoning the new top design.
- Editors can publish a quick "عاجل" line or ticker headline in seconds, without creating a draft, cover image, slug, or article page.
- Optional links let quick rows point to a live article, category, or external URL when one exists.
- Existing article-driven breaking/latest behavior remains the default when the arrays are empty.
- No new client-side JavaScript; ticker/breaking rendering stays server-rendered.

### Negative / risks

- The desktop left rail shows only the first five ticker rows so it stays beside the top design; the top bar and classic rail still expose more headlines.
- Manual rows have no automatic per-row timestamp/expiry or scheduling; they stay until an editor reorders or removes them.
- The two new globals add migration and purge-hook surface; their update access must remain admin-only.
- Breaking headlines without links have no article destination by design, but must be reviewed for clarity.

## Verification required

- Unit test for quick-row normalization (safe/unsafe links, empty headlines, order).
- HTTP integration test creating linked/unlinked ticker rows and a breaking row, checking invalid URL 400, rendering them on `/`, and restoring the globals.
- Chrome check that both admin pages/menu entries exist and expose add-row buttons; homepage ticker/admin behavior visually checked.
- Chrome desktop check: ticker sits left of the top block, the top feature height still equals the 3-row stack, and the marquee animation direction is `reverse` (left-to-right).
- Fresh-database migration run of all nine migrations.

## Follow-ups

- Add expiry/scheduling or a per-item time only if the owner asks.
- Add an admin toggle for ticker placement/order if the below-top placement needs revisiting.
