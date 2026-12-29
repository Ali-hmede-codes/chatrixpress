# ADR-0032: Configurable "على مدار الساعة" box

- **Status:** Accepted
- **Date:** 25 Dec 2026
- **Amends:** [ADR-0013](0013-manual-ticker-and-breaking-headlines.md) (rail look, five-row limit) and [ADR-0014](0014-single-breaking-news-source-for-ticker.md) (row order); breaking headlines still come from the one **الأخبار العاجلة** page
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md)

## Context

The owner asked to fix the desktop design of the box and to control how it works and how it shows breaking news. On desktop, breaking headlines had no time so rows did not line up, the box was indented from the page edge, the "عاجل" label was hard to notice, and a fixed limit of five rows left empty space or was cut short. The only setting was the content source.

## Decision

- Settings live in **الصفحة الرئيسية → شريط «على مدار الساعة»** (admins only), with a link from the breaking news page: on/off, title, look, source, order, number of rows (3 to 12), highlight of the newest breaking item, and time.
- Three looks share one markup and differ only in CSS: `timeline` (default), `box` and `simple`.
- Breaking headlines and breaking articles are merged and sorted by time. `breakingFirst` (default) puts them above other articles; `newestFirst` sorts everything by time. The limit applies after sorting.
- Every row shows its time: the clock for today, the date for older news. Manual headlines use `addedAt`.
- Above 1100px the box is exactly as tall as the stories beside it and longer lists scroll inside. Tablets use two columns. Phones show every row in one column (a first version cut the list to five; the owner asked for all of them on 29 Dec 2026).
- The box does not move by itself. The top bar remains the only auto-moving element.

## Consequences

- Migration `20261225_145417_add_ticker_box_settings` adds columns with defaults, so existing sites get the new look without editing anything and keep their saved source.
- `tickerSource` is nullable in the database because the field is hidden while the box is off; unknown or missing values fall back to `both`.
- The classic top layout now stacks at 1100px instead of 980px so both layouts share the same rules.
