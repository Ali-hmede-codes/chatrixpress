# ADR-0035: Normal headlines, and an image or video on a headline

- **Status:** Accepted
- **Date:** 28 Dec 2026
- **Amends:** [ADR-0013](0013-manual-ticker-and-breaking-headlines.md) and [ADR-0014](0014-single-breaking-news-source-for-ticker.md) (every manual headline was breaking and text only), [ADR-0033](0033-outgoing-webhooks.md) (new keys in the breaking news message)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`25-webhooks.md`](../25-webhooks.md)

## Context

The owner said some quick news is not breaking, and asked to choose **عاجل** or not for each one, to add an image or a video, to receive all of it through the webhook, and to keep adding news very easy.

## Decision

1. Each row of the `breaking-news` global gets `breaking` (default true), `image` and `video`.
2. The text stays required. The bars, screen readers and the webhook message all need it, and it becomes the image's alt text or the video's title, so the editor writes it once.
3. A headline has at most one file. Adding an image removes the video, and the reverse.
4. There is no separate field for YouTube. A YouTube, Vimeo or direct video link in the existing link field is the video, and it plays on the site instead of leaving it. If a file was uploaded too, the file is shown and the link stays a link.
5. A normal headline appears in the same bars without the **عاجل** label, color or highlight. With "breaking first" ordering it comes after the breaking news.
6. The webhook event is still `breaking_news.created` for both kinds, with `data.breaking` to tell them apart. A new event type would have been silently missed by systems that already receive this one.
7. The message has one `mediaUrl`, set only when there is a file to download. A receiver needs one rule: send the file with `text` as its caption, or send `text` alone.

## Consequences

- Migration `20261228_134148_add_breaking_news_media`. Existing headlines stay breaking.
- **Existing receivers now also get normal headlines.** The ready `text` is already right for both; a system that adds its own "breaking" wording must check `data.breaking`.
- Uploaded files stay in the media library after the headline expires, so a receiver can still download them. Delete them there when they are not needed. Deleting a file turns its headline into plain text.
- The bars load a little JavaScript for opening media, only for headlines that have it.
