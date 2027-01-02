# ADR-0040: Articles open in a panel over the page

- **Status:** Accepted
- **Date:** 1 Jan 2027
- **Related docs:** [`06-frontend-blueprint.md`](../06-frontend-blueprint.md) section 4.3

## Context

The owner wants a click on an article to open it over the current page instead of going to the article page: from the bottom on phones, on the left on big screens, with a way to the full article page.

## Decision

1. **Every article link inside the public site** opens the panel. Links need no special code: the Next.js route `@panel/(.)article` takes them over.
2. **The address becomes the article's own.** Sharing, refreshing, opening in a new tab, direct visits and search engines get the full article page, which is unchanged.
3. **The panel shows the story only:** category, title, summary, author, time, picture or video, the whole text and share links. Related articles, hashtags and the author card stay on the full page.
   **Changed 2 Jan 2027 (owner request):** the panel also shows the site's own ads, in the same places as the full page. See [`26-ads.md`](../26-ads.md), section 2.
4. **«فتح صفحة المقال كاملة»** always stands at the bottom and loads the full page.
5. **Closing goes back in the browser history:** the close button, a press outside, Esc, the back button, and pulling the top of the panel down on phones. The page behind keeps its place.
6. The panel stands on the left from 900px.

## Alternatives

- **A "quick read" button on each card:** the owner wants the normal click to open the panel.
- **Only the first paragraphs in the panel:** readers would need a second page load to finish a story.

## Consequences

- Readers who stay in the panel see no network ads and no related articles.
- An article without a public version (deleted, moved) loads as a full page, which handles redirects and the 404 page.
- Next.js scrolls the page to new content after a click. `NoPageScroll` stops that; the panel, its loading state and its page each need it.
- `@panel` must not get a catch-all page: it clashes with the admin route. The panel hides itself when the address is not an article.
