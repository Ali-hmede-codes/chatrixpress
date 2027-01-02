# ADR-0043: One look for breaking news and a timeline for «على مدار الساعة»

- **Status:** Accepted
- **Date:** 2 Jan 2027
- **Amends:** [ADR-0032](0032-configurable-around-the-clock-box.md) (time labels, flag) and the "no container, no pill" look of the top bar
- **Related docs:** [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md)

## Context

The owner asked for the list and the breaking news to follow the ideas of aljazeera.net. There, «عاجل» is a red pill with a beating dot, breaking items are short lines on a thin timeline with «منذ 8 دقائق», and large stories carry their title on the picture. On this site «عاجل» was small red text, a clock hour did not tell how fresh a headline was, and breaking rows looked like all others.

## Decision

- **Three-column top:** the list is a timeline: a dot, the time above the headline and a small picture at the side, also on phones. Its one large story has the title on the picture.
- **«عاجل» block:** breaking entries at the start of the list stand in their own tinted block with the red pill. The newest is larger when `tickerHighlightBreaking` is on. With `newestFirst`, breaking rows keep their place in time and only carry the flag. Without breaking news there is no block.
- **Time:** «الآن», «منذ 8 دقائق», «منذ 3 ساعات», then the date after 24 hours. `TimeAgo` counts on in the browser every 30 seconds, so a cached page does not show an old label. The full date is the `title` of the `time` element. The head of the list shows «آخر تحديث» only when the newest item is less than a day old.
- **Top bar:** a rounded frame. Its label is the red «عاجل» pill only when every headline in it is breaking; otherwise it is a dark «آخر الأخبار» and each breaking headline has its own flag.
- **Red means breaking.** Titles and ordinary labels use the text colour. All colours come from the theme tokens.
- The box of the other two top layouts keeps its three looks and gets the same flag, dot and time.
- The side columns are measured against the new, shorter rows, and manual headlines count towards the length of the middle column.

## Consequences

- No new settings and no migration; the existing list settings control everything.
- `NewsTime` is the one component for headline times and `.breaking-label` / `.live-dot` the shared marks.
- `prefers-reduced-motion` stops the beating dot.
- On a site with few articles and many breaking headlines the side columns can end before the middle.
