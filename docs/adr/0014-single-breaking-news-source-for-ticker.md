# ADR-0014: One breaking-news source for the top bar and ticker

- **Status:** Accepted
- **Date:** 2026-12-19
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amends ADR-0013 (the separate `news-ticker` global is removed); amended by ADR-0018 (24-hour expiry for manual headlines)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0013`](0013-manual-ticker-and-breaking-headlines.md)

## Context

ADR-0013 added two admin pages/globals: `news-ticker` ("على مدار الساعة") and `breaking-news` ("الأخبار العاجلة"). The owner asked to merge them so "على مدار الساعة" uses the same breaking headlines and editors do not enter the same content twice.

Both lists are quick text rows; in practice the ticker should show the same urgent headlines as the top bar, followed by the automatic latest/breaking article rows.

## Decision

1. Keep **الأخبار العاجلة** (`breaking-news`) as the single admin page and data source for manual quick headlines.
2. Remove the separate `news-ticker` global, its admin page, and its API read. The same `breaking-news` rows render in both the animated top bar and the "على مدار الساعة" ticker, with the "عاجل" marker, and still respect the `breaking` flag and `homepage.showBreaking`.
3. The ticker continues to append article-derived latest/breaking rows after the manual rows; an empty list leaves existing article behavior unchanged.
4. Add migration `20261219_173441_merge_ticker_into_breaking_news`, which drops the empty legacy `news_ticker` / `news_ticker_items` tables. The admin page and API `/api/globals/news-ticker` are retired.
5. Keep the same fields (`headline`, optional safe `url`) and admin-only update access; no new client-side JavaScript is introduced.

## Consequences

### Positive

- Editors manage quick urgent headlines in one place.
- The top bar and ticker always use the same manual breaking list, so they cannot drift.
- The old duplicate admin page/API surface is removed, reducing menu confusion.
- Existing article-driven ticker behavior remains when no manual rows exist.

### Negative / risks

- The separate ticker-only headlines are no longer available; all manual quick rows are breaking headlines.
- The merge migration drops old ticker tables; on the current database they contained no headline rows (only the empty global record), so no headline content was lost.
- Any bookmarks/scripts using `/api/globals/news-ticker` now get 404 and should use `/api/globals/breaking-news`.

## Verification required

- Integration test uses the single `breaking-news` list, verifies the old ticker endpoint is 404, renders linked/unlinked rows with both bar/ticker markers, and restores the original list.
- Fresh-database migration run of all ten migrations.

## Follow-ups

- If separate ticker-only headlines are needed later, add an explicit placement field rather than a second duplicated page.
