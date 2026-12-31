# ADR-0039: Stories («القصص»)

- **Status:** Accepted
- **Date:** 1 Jan 2027
- **Related docs:** [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md) section 2.9, [`04-data-model.md`](../04-data-model.md), [`05-permissions.md`](../05-permissions.md), [`19-modular-features-and-removal.md`](../19-modular-features-and-removal.md)

## Context

The owner asked for stories like Instagram: pictures with a caption, or videos, shown at the top of the homepage with a switch to show or hide them. Authors can add stories too. Readers swipe between them, and one page shows all stories.

## Decision

1. **One story is one circle** with a title and 1 to 10 slides. A slide has a picture, a video, or both; with both, the picture is the video's cover. The caption (up to 200 characters) and link are optional.
2. **Existing files:** pictures come from `media` and videos from `videos`. A video used in a story cannot be deleted.
3. **Two places:** a row of circles at the top of the homepage and a paginated `/stories` page. The admin chooses how long a story stays on the homepage: 24 hours (default), 3 days, 7 days or always. After that it stays on `/stories`.
4. **Two switches:** the `stories` flag turns off the whole feature, and `homepage.showStories` hides only the homepage row. Each story also has its own switch. Showing a hidden story again counts as publishing it anew.
5. **Authors publish stories directly**, without review, as with breaking headlines (ADR-0028). They see, edit and delete only their own; admins manage all. `authorsCanPublish` covers articles only.
6. **Gestures follow the Arabic reading direction:** tap the left side or swipe right for next, tap the right side or swipe left for previous. Hold pauses, swiping down closes. Arrow keys, Esc and a pause button do the same without touch.
7. **Slides advance by themselves** only inside a story the reader opened: 6 seconds for a picture, the full length for a video. Videos start muted. The homepage row never moves by itself.
8. **Seen circles** are remembered in the reader's browser only. Nothing is sent to the server and there are no view counts.

## Alternatives

- **Delete stories after 24 hours, like Instagram:** the owner wants a page with all stories.
- **Author stories wait for review:** slow for short-lived news, and different from breaking headlines.
- **A page for each story:** thin pages for search engines. The viewer opens over the current page.
- **A stories library:** adds weight to the homepage for what native pointer events already do.

## Consequences

- Migration `20261231_231427_add_stories` adds the story tables, the flag and the homepage switch. Existing data is unchanged.
- An author's story is public at once. An admin can hide or delete it afterwards.
- With the edge cache, a story can stay on the homepage about 5 minutes after its time ends.
- Videos are served as uploaded, without conversion. Short MP4 files work best.
- `stories` is now a reserved page slug.
