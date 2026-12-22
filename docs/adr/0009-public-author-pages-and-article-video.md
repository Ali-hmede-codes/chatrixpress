# ADR-0009: Public author pages and article video links

- **Status:** Decided (owner request, 19 Dec 2026); the uploaded-video deferral consequence is superseded by [ADR-0010](0010-simplified-editor-and-uploaded-video.md) (direct local video uploads, 19 Dec 2026).
- **Supersedes:** the "no author pages" scope exclusions in docs 00, 01, 07, 15, 16, 21 and ADR-0004.
- **Related:** [`05-permissions.md`](../05-permissions.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`07-seo-and-redirects.md`](../07-seo-and-redirects.md), [`11-security.md`](../11-security.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md).

## Context

The owner asked for public author pages, a directory of writers, visible bylines on
the homepage, a more modern article layout, and a way to show article videos. The
original v1 scope excluded author pages and there was no public video field.

## Decision

### Author profiles

- Add admin-managed public profile fields to `users`: `jobTitle`, `bio`, and
  `avatar` (media relationship). The Users collection stays closed to anonymous
  REST callers (`/api/users` remains admin/self only).
- Public pages:
  - `/authors` — directory of staff accounts with at least one published article;
  - `/author/{id}/{name-slug}` — profile and paginated works
    (`/page/{N}`), with 308 redirects from `/author/{id}` and wrong/missing slugs.
  - The slug is derived deterministically from the current display name; the id
    keeps the URL unambiguous.
- Public profile reads go through server-only helpers in `lib/authors.ts` using
  the Local API with a narrow `publicAuthorLookup` context (the same kind of
  server-only narrowing already used for redirect resolution). They project only
  `id`, `name`, `jobTitle`, `bio`, and `avatar`. Email, password/session fields,
  login attempts and the rest of the auth record are never selected or rendered.
- `articles.author` becomes readable as a relationship id so byline links can be
  built. The related `users` document is not populated for guests.
- Public author pages include `ProfilePage` + `Person` JSON-LD, contain a visible
  breadcrumb, are listed in `/sitemap.xml`, and the article `Person` JSON-LD gains
  the author profile URL.
- User profile changes purge `/`, `/authors`, `/sitemap.xml`, the old/new author
  URL, and the author's published articles. Article `authorName` remains the
  required byline snapshot; the author page shows the current profile name.

### Article video

- Article video is **URL-based**, not uploaded video files in this version:
  - YouTube (including Shorts/Live) and Vimeo links are accepted;
  - direct HTTPS MP4 / WebM / Ogg URLs are accepted;
  - arbitrary iframes, HTTP URLs, credentialed URLs and non-video URLs are rejected.
- Video is rendered only through a click-to-play facade. Embeds use
  `youtube-nocookie.com` / Vimeo DNT hosts and load after the reader activates
  playback. Direct files use a native `<video>` element.
- Video articles replace the article hero image with the player and use the cover
  image as the poster/facade. Cards and the homepage lead show a small "فيديو"
  marker.
- `videoUrl` and `videoTitle` are normal staff-editable article fields validated in
  the article `beforeChange` hook. The `media` collection remains image-only.
- **Inline video block (owner request, 19 Dec 2026):** the same allowlisted HTTPS
  video URL can be inserted inside the article body through a Lexical
  `videoEmbed` block with optional title and caption. The public RichText renderer
  re-validates the URL and uses the same click-to-play facade; no arbitrary
  iframe/HTML block is added. The fixed formatting toolbar and `/` command menu
  expose the image upload and video-block actions.

## Consequences

- New migration: author profile columns and article video/version columns.
- Video playback was verified with a temporary development URL; no fake video is
  added to seeded/production content.
- Uploading video files (size limits, transcoding, storage, range requests,
  thumbnails) is explicitly deferred. If the owner needs uploads, it needs a
  separate storage/processing decision.
- Existing author-name snapshots can differ from a renamed profile until the
  article is saved; this is the existing snapshot contract, not a new one.
