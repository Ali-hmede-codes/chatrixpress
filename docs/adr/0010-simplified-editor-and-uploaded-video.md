# ADR-0010: Simplified article editor, automatic related articles, and direct video uploads

- **Status:** Accepted (owner request, 19 Dec 2026)
- **Supersedes:** the deferred uploaded-video decision in [ADR-0009](0009-public-author-pages-and-article-video.md), the manual related-articles override requirement in docs 04/06/22, and the relationship-drawer-only hashtag UX in [ADR-0007](0007-managed-hashtags-and-tag-hub.md).
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`05-permissions.md`](../05-permissions.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`10-media-storage.md`](../10-media-storage.md), [`20-hashtags-and-keywords.md`](../20-hashtags-and-keywords.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md)

## Context

The owner said the article creation screen was too detailed for ordinary users and asked for:

- fewer visible fields and more automatic behavior;
- related articles chosen by the system, not a manual chooser;
- a simple way to type custom hashtags instead of a relationship picker;
- direct video upload from the article form, "like an image";
- an easy path that does not require every step to be understood in detail.

The earlier v1 decision kept uploaded video files out of scope because they need storage, size, and backup rules. Local media storage and its backup already exist, Payload local uploads support byte ranges, and the owner explicitly requested uploads, so the decision is revisited.

## Decision

### 1. Simplified article form

The article editor is split into three tabs:

1. **المقال** (the only tab ordinary editors normally need): title, excerpt, cover image, body, category, hashtags, and uploaded video. The cover and video fields use Payload upload fields, so a file can be uploaded without leaving the form.
2. **خيارات متقدمة**: slug, cover caption, external video URL/title, article type, publication date, and the admin-only editorial flags. Admin-only fields use an admin-only visibility condition and remain server-protected by field access.
3. **SEO**: the plugin SEO group, auto-filled as before.

`author` and `authorName` are hidden from the form and stay server-set. The legacy `relatedArticles` field is hidden and no longer writable; existing rows are preserved. The excerpt is optional: when empty, it is derived from the first part of the body. Slug, author, first-publish date, SEO metadata, related articles, and the related list remain automatic.

### 2. Related articles are automatic

- The public article page no longer reads the manual `relatedArticles` value.
- `getRelatedArticles()` queries published articles in the same category and with shared tags, scores them (2 points per shared tag, 1 for the same category), breaks ties by newest `publishedAt`, and takes up to 3. If fewer than 3 exist, the newest published articles fill the rest.
- The `relatedArticles` feature flag still hides the block and skips the queries. Existing manual relationship data is kept but unused.

### 3. Free-form hashtag entry

- The article hashtag field keeps the `tags` relationship as its storage; hidden relationship-drawer plumbing is replaced by a custom admin field with chips and a text input.
- Typing a hashtag and pressing Enter/comma/«إضافة» calls `POST /api/hashtags`. Signed-in staff can resolve existing tags or create missing ones through the normal tag hooks (normalized `key`, Arabic slug, duplicate checks). `GET /api/hashtags?ids=...` resolves selected tag ids for chips. The endpoint is authenticated, not a public write surface.
- Permissions do not change: authors may create and attach tags; only admins edit or delete tag metadata. The article hook still enforces a maximum of 10 valid, deduplicated tag ids.

### 4. Direct video uploads

- New upload collection **`videos`**: local storage under the existing media root in a `videos/` subfolder, so the existing media backup covers it; accepted types MP4, WebM, and Ogg (Theora required for Ogg); maximum 200 MiB; no transcoding, compression, or generated thumbnails in v1.
- The real bytes are checked for a known container signature and size before Payload stores the file. The browser-provided MIME is replaced by the detected type. MIME type alone is not trusted.
- Staff may upload (create); only admins may update/delete. Deleting a video that is still attached to an article's hero video is blocked with an Arabic message.
- Articles gain an optional `videoFile` upload relationship. The public player uses the uploaded file first and falls back to the existing validated `videoUrl`. The inline `videoEmbed` block accepts either an uploaded `video` or the validated URL. The same privacy-friendly facade and direct playback path are used.
- Payload's local file handler serves the files with `Accept-Ranges`/`206` support. Video URLs are cacheable like media, excluded from the proxy matcher so upload bodies are not buffered/truncated by Next.js, and allowed in `robots.txt` under `/api/videos/file/`.
- No `VideoObject` JSON-LD is added in this pass; existing page metadata/schema behavior is unchanged.

## Consequences

### Positive

- A non-technical editor can publish with title, cover, body, category, and optional hashtags/video; other fields move out of the way.
- Related articles need no maintenance and stay relevant through tags/category.
- Custom hashtags work without opening a relationship drawer or a full tag form.
- Uploaded video stays in the existing local-media backup and uses native browser playback without a new service.

### Negative / risks

- New migration (`videos` table, `articles.video_file_id` and version column, relation indexes). Existing video URLs still work.
- Disk use grows with video files; the backup footprint grows accordingly. The 200 MiB limit and Caddy/body limits must stay aligned before deployment.
- No transcoding means editors must upload a browser-compatible file; no poster/thumbnail is generated.
- The `videos` delete guard checks the article hero relation (`articles.videoFile`). Inline `videoEmbed` references are not scanned; detach those before deleting a video (the renderer simply skips a missing inline relation).
- Hiding a field is interface ergonomics only; access rules and hooks remain the security boundary.
- The manual `relatedArticles` database rows remain; a future cleanup migration needs a backup and explicit owner approval.

## Verification (19 Dec 2026)

- Unit tests: uploaded-video signature/size validation, uploaded-video parsing, automatic excerpt, automatic related ranking, free-form hashtag parsing.
- HTTP integration tests: authenticated hashtag resolve/create, direct video upload, byte-range response, author update/delete denial, 11 MB upload not truncated by the proxy, invalid video rejection, auto excerpt, uploaded hero video, uploaded inline video, delete guard, automatic related section.
- Admin Chrome checks: the article form shows the compact content tab, advanced and SEO tabs, admin-only fields hidden from authors, the hashtag chips/input working with an existing and a new tag, and the video upload drawer accepting a file and attaching it to the article field. Screenshots are under `docs/assets/admin-2026-12-19-simplified/`.
- `npm run typecheck`, `npm test`, `npm run test:int` (32), and `npm run build` passed after the change.
- All six committed migrations applied cleanly to a fresh temporary PostgreSQL database; the `videos` table has a nullable `title` and the article/version video relation columns/indexes/FKs were created.
