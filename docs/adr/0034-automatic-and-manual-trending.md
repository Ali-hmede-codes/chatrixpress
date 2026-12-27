# ADR-0034: Automatic and manual trending

- **Status:** Accepted
- **Date:** 27 Dec 2026
- **Amends:** [ADR-0008](0008-curated-design-and-editorial-trending.md) (trending was chosen by hand only). Its rule against view, like and reaction counters is unchanged.
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md)

## Context

The owner asked for trending to work both automatically and by hand, and for a better design on the homepage. Until now editors had to pin or flag every article. With two picks the section showed two text lines, and the latest articles appeared only when nothing was picked.

## Decision

### Setting

One select, **الصفحة الرئيسية → رائج الآن → كيف تُختار الأخبار الرائجة؟** (`homepage.trendingMode`), applies to the homepage section and to `/trending`:

| Value | Behavior |
| --- | --- |
| `mixed` (default) | Pinned articles, then flagged articles, then automatic ones |
| `auto` | Automatic only. Pins and flags are ignored but stay saved |
| `manual` | Pinned and flagged articles only. With none, the section is hidden and `/trending` shows its empty state |

### Automatic ranking

The ranking reads only what is already stored with the newest 100 published articles. Nothing about readers is recorded.

- Score = freshness × (1 + boosts). Freshness halves every 24 hours.
- Boosts: breaking 0.5, featured 0.35, busy tag up to 0.6 (0.15 for each other article of the last 48 hours that shares the tag), busy category up to 0.15 (0.03 each).
- Boosts multiply freshness, so an old breaking story cannot stay on top.
- Articles of the last 7 days are ranked, up to 20. If there are fewer than 13, older articles follow, newest first, so a quiet site still has a full section.

### Never shown

- Drafts, articles dated in the future, and repeats. This also applies to pins.
- An article whose `trendingUntil` has passed, or that was flagged without an end time more than 48 hours after publication. It does not come back automatically either.

### Homepage repeats

The top of the homepage already shows the newest articles, which also rank high. Automatic picks therefore skip articles shown there and repeat them only when nothing else is left. Manual picks are never skipped. For this reason the homepage section can differ slightly from the first five articles of `/trending`.

### Design

The first article is a large image with its title on it, and the next four are numbered rows with small images. Desktop puts them side by side, tablets put the rows in two columns under the image, and phones use one column. `/trending` opens with the same block and continues with numbered rows. Both reuse the cards of the homepage sections and the design tokens, so all presets work.

## Consequences

- Migration `20261227_205924_add_trending_mode` adds one column with the default `mixed`. Existing pins and flags keep their places, and the empty places now fill up.
- In `manual` mode the old "latest articles" fallback is gone, because "manual only" has to mean that.
- The order changes with time without any scheduled job. The edge cache can delay a change by up to 300 seconds.
- `TrendingBadge` was removed: a "رائج" label on every row under the title "رائج الآن" said nothing new.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Count page views | Declined in ADR-0008: privacy, write traffic, and the edge cache hides most visits from the server |
| Show the score settings in the admin | More fields than the owner needs; the numbers are constants in `lib/trending.ts` |
| Store the automatic list with a scheduled job | The ranking is cheap and its reads are already cached (ADR-0031) |
