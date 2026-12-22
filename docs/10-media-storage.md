# 10 - Media storage on the VPS

**Status:** Decided by [ADR-0001](adr/0001-local-media-and-offsite-backups.md).
**Verify at build:** Payload upload config options, local file route behavior, `afterRead` URL normalization, sharp validation behavior, image optimizer `localPatterns`/formats, and Cloudflare cache behavior for media.

## 1. Decision summary

- Primary media storage is a **local persistent directory on the Contabo VPS**: host `/srv/chatrixpress/media`, mounted into the `app` container at `/data/media`.
- Payload's official S3 storage adapter is **not installed** in v1.
- Media is served through the app/CDN, never directly from an object bucket. Cloudflare caches media files and optimized images. The app resizes/optimizes with Payload + sharp + Next image optimizer.
- **Off-site backup is mandatory** because the media is not in PostgreSQL: nightly restic snapshots include the DB dump and this directory and go to a private bucket. A DB-only backup is incomplete.
- **Video files use the separate `videos` upload collection** under the same media root (`/data/media/videos`) — owner request, ADR-0010. The image-only `media` pipeline stays unchanged. Article video can be an uploaded `videoFile` or an external `videoUrl` (YouTube/Vimeo/direct HTTPS MP4/WebM/Ogg); uploaded files use the same backup as images. There is no transcoding/thumbnail pipeline.

## 2. Storage layout and permissions

```text
Host (VPS)                                 Container (app)
/srv/chatrixpress/media  <-- bind mount -->  /data/media
  <original files>
  <Payload-generated size files>
  videos/                  <-- uploaded article videos (original files only)
```

- Compose volume entry: `/srv/chatrixpress/media:/data/media` (bind mount, local persistent storage). Create on the host with the app container's runtime UID/GID (standalone Next image runs as non-root `nextjs`, usually UID/GID `1001` — verify the built image's `/etc/passwd`).
- Host command example (run as root during first setup):

```bash
install -d -o 1001 -g 1001 -m 750 /srv/chatrixpress/media
```

- The app user must be able to write new files and read existing files. Files should not be world-readable (`640/750` is fine). The backup process runs as root and can read them.
- Do not mount media into the Caddy container. Caddy proxies media requests to the app; Cloudflare caches the responses.
- `.gitignore` and `.dockerignore` must never include real media; local dev uses its own `MEDIA_DIR` (e.g. `./.media`) and is not committed.
- This directory is the only copy of media outside backups. Losing it without a backup loses article images permanently.

## 3. Payload upload configuration

| Option | Value / rule |
| --- | --- |
| `staticDir` | `process.env.MEDIA_DIR` in dev; `/data/media` in production container (must be the mounted directory) |
| accepted types | JPEG, PNG, WebP, AVIF only; no SVG/GIF/PDF/archives/video |
| max file size | 10 MiB per file; overall multipart request <= 12 MiB |
| max files per request | 1 |
| image sizes | `thumbnail` 300, `square` 500x500, `small` 600, `medium` 900, `large` 1400, `xlarge` 1920, `og` 1200x630 (remember Payload image sizes are width-based unless height/crop specified) |
| `focalPoint` | true (admin picks a focal point; frontend may use `object-position` for crops) |
| `pasteURL` | false |
| `adminThumbnail` | `thumbnail` |
| generated formats | keep original format for variants in v1; Next/Image converts to WebP at delivery. Revisit if image optimizer cost is high. |

### 3.3 Direct video uploads (`videos`, ADR-0010)

| Option | Value / rule |
| --- | --- |
| `staticDir` | `path.join(resolveMediaStaticDir(), 'videos')` (same mounted media root, so the existing backup includes it) |
| accepted types | `video/mp4`, `video/webm`, `video/ogg` (Theora video required for Ogg) |
| max file size | 200 MiB per file, enforced on the real bytes in a `beforeValidate` hook |
| validation | container-signature check for MP4 `ftyp` (rejecting QuickTime/audio-only M4A brands), WebM EBML+`webm`, and Ogg+`theora`; client MIME is replaced with the detected type |
| transcoding/thumbnails | none in v1; editors upload a browser-compatible file |
| fields | optional `title` auto-filled from the filename when empty; Payload file metadata |
| response | local file route with `Accept-Ranges`/206, long-lived cache headers, `X-Content-Type-Options: nosniff` |

Upload routes (`/api/media` and `/api/videos`) are excluded from the Next.js `proxy.ts` matcher so the proxy does not buffer request bodies (Next's default proxy buffering limit is 10 MB). Caddy/any reverse proxy must allow a body at least slightly above 200 MiB before launch.

### 3.1 Validation (do not trust MIME or extension)

- `mimeTypes` only filters the admin file picker and **skips Payload's automatic restricted-file verification** according to Payload docs. It is not a security boundary. Perform explicit validation in a hook.
- Use `sharp(fileBuffer).metadata()` (sharp is already a dependency for Payload/Next) to verify:
  - detected format is `jpeg`, `png`, `webp`, or `avif`;
  - width/height are within reasonable bounds (e.g. >= 200 px and <= 10,000 px);
  - page count is 1 (reject animated/multi-page files);
  - no oversized decompression bomb (dimensions check plus sharp `limitInputPixels` defaults; reject on error).
- Reject SVG always (XSS risk when served from the same origin), HTML, PDF, and unknown binaries.
- Size limits: `limits.fileSize: 10 * 1024 * 1024`, `requestSizeLimit: 12 * 1024 * 1024`, `files: 1`. Verify option names at build.
- Return clear Arabic validation errors.
- Caddy also applies a request body cap (e.g. 16 MB) to all routes as defense in depth; Payload enforces the tighter limits.

### 3.2 Fields and library behavior

- `alt` required (Arabic alt text; used by accessibility and OG image alt).
- `caption`, `credit` optional.
- Public read; authenticated staff create; admin-only update/delete (see permissions matrix).
- Authors upload but cannot replace or delete media. Operational rule and admin help text: **to change a published image, upload a new media record and swap the reference.** Replacing file content under the same URL can leave Next/Cloudflare optimized copies stale.
- The admin Media tab opens as an image-card gallery (ADR-0022), with a table toggle that preserves column choice, selection, and bulk actions. Media relation pickers (for example the article cover picker) keep Payload's selectable table, so choosing an existing image still works.
- Deleting media that is still referenced by an article or page should be blocked or warned. If Payload does not enforce this, add a `beforeDelete` check that denies deletion when referenced; at minimum admin runbook and a test. Deleting an image used by a cached article creates broken images until purge/re-render.

## 4. File URLs and serving

Payload local uploads are served at:

```text
/api/media/file/{filename}
/api/videos/file/{filename}
```

- `serverURL` is set for CSRF/auth correctness. Payload then returns absolute file URLs. Add an `afterRead` hook that normalizes `url` and `sizes[*].url` to root-relative paths for rendering. Keep `absoluteMediaUrl()` for metadata/JSON-LD. Verify admin, REST, and Local API behavior at build; test all three.
- Frontend `Media` component builds `next/image` sources from the relative URL. Next optimizer requests `/_next/image?url=/api/media/file/...&w=...&q=...`; its internal handler reads the media handler/file without a public network round trip. If Next attempts a remote fetch, fix the URL normalization or configure `images.remotePatterns` only as a last resort (avoid an origin -> Cloudflare -> origin loop).
- Media `modifyResponseHeaders`: set `Cache-Control: public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400`, `X-Content-Type-Options: nosniff`. Verify Payload's `modifyResponseHeaders` option shape at build. Ensure it does not add cookies or `Vary: Cookie`.
- Cloudflare Cache Rule caches GET/HEAD `/api/media/file/*` at the edge for 1 month (see caching doc). Non-GET and authenticated staff requests bypass by rule.
- `robots.txt`: `Disallow: /api/` with `Allow: /api/media/file/` and `Allow: /api/videos/file/` so crawlers can fetch article and structured-data media.
- Do not expose a directory listing. Payload serves known files only; Caddy does not map `/srv/chatrixpress/media` directly.

## 5. Image optimization pipeline

1. **Upload:** original stored; sharp generates configured Payload sizes.
2. **HTML:** frontend selects a Payload size/URL and dimensions, builds `next/image` with accurate `sizes`.
3. **Next optimizer:** resizes to requested width if needed and converts to WebP; caches in the container's `.next/cache/images`.
4. **Cloudflare:** caches `/_next/image` and direct media URLs; anonymous readers rarely reach the origin.

Notes:

- **Formats:** start with WebP only (`images.formats: ['image/webp']`). AVIF is deferred until Cloudflare cache-key behavior for `Accept` negotiation is verified. Serving an AVIF cached response to a browser that does not accept AVIF would break images. Record the check in the research log.
- **Sizes/qualities:** verify Next 16 `images.qualities`/`formats` config shapes. Only allow the qualities actually used.
- **Priority:** only the home main story and article hero use `priority`/`fetchPriority="high"`; all other images lazy-load.
- **CLS:** always pass width/height or use a fixed aspect-ratio wrapper. Media docs include width/height from Payload; generated sizes include their own.
- **Fallbacks:** if a requested size is null/missing (small original or crop), use the largest available size or original. Do not generate broken URLs.
- **Focal point:** use `object-position` from the media doc's focal point for cropped cards if implementing; optional in v1.
- **Image optimizer cache:** container-local, lost on redeploy; it repopulates. Monitor container disk usage; set a reasonable retention/cleanup if Next doesn't bound it (verify).
- **Local images with query strings:** media URLs have no query string; if future transformations add one, configure Next `images.localPatterns` accordingly.

## 6. Filenames, disk, and lifecycle

- Let Payload/sharp generate filenames according to current docs; test Arabic and space-containing original filenames to ensure URLs and Next optimizer handle percent-encoding. If filenames cause problems, add a sanitization hook that produces ASCII-safe unique names; record the rule.
- Request a filename uniqueness check. Payload normally avoids collisions; do not overwrite an existing file silently.
- Monitor disk usage: alert at 75% and 90%. Media grows with uploads and generated sizes (multiple variants per image).
- No automatic media deletion in v1. Admin can delete unreferenced media after a reference check. Avoid orphan files from failed uploads; verify Payload cleans temp files.
- Media is included in every nightly restic snapshot. Deleting media on the host does not remove it from restic snapshots until retention prunes it; this is desirable for recovery.

## 7. Backup and restore coupling

Backup set:

1. PostgreSQL custom-format dump (`pg_dump -Fc`) created from the running `postgres` container.
2. The entire `/srv/chatrixpress/media` directory.

restic snapshots both in one snapshot (or at least the same run/tag) so a restore can select a matched DB dump + media state. Full procedure, retention, encryption, and restore test steps are in [`13-deployment-and-operations.md`](13-deployment-and-operations.md). Key rules:

- A DB-only backup is **not** acceptable.
- The restic repository password must be stored outside the VPS. Losing it makes off-site backups unreadable.
- Test restore of media files and verify checksums/counts, not just that restic exits 0.
- If restoring to a new VPS, recreate `/srv/chatrixpress/media` with correct UID/GID and permissions before starting the app.

## 8. Security notes

- No SVG uploads; raster validation with sharp for images.
- Video uploads require real MP4/WebM/Ogg video signatures and the 200 MiB limit; arbitrary files disguised with a `video/*` MIME are rejected. Staff may upload; only admins may update/delete; deleting a video still used as an article hero `videoFile` is blocked. Inline `videoEmbed` references are not scanned by the delete guard and should be detached first.
- The admin Videos tab opens as play cards with format/size metadata (ADR-0022), keeping Payload's table behind a **عرض الجدول / عرض البطاقات** toggle and in the article editor's video picker drawer.
- Do not trust `Content-Type` from the client or file extension.
- Upload endpoints require staff auth; Cloudflare rate limiting may be added on upload routes if abuse appears (normal staff usage unaffected).
- Staff sessions can access admin; no reader upload path exists except none (forms have uploads disabled).
- Exif metadata: sharp may strip or retain metadata depending on config. Strip GPS/EXIF from published images to protect sources if needed; verify Payload/sharp behavior and add if required (privacy hardening, not a launch blocker unless sources are sensitive).
- Media files are public by URL if known; do not upload confidential documents to the media library. There is no private documents collection in v1.

## 9. Failure modes and runbook pointers

| Symptom | Likely cause | Check / fix |
| --- | --- | --- |
| Uploads fail with EACCES | Host directory owner doesn't match container UID | `docker exec app id`; fix `chown` on host; restart app |
| `next/image` returns 400 "url parameter is not allowed" | URL absolute/not allowed by local patterns | Ensure relative `/api/media/file/...`; verify Next `localPatterns` |
| Images 404 after deploy | Media mount missing or wrong path | Check `docker compose config` volume and `ls /srv/chatrixpress/media`; container `ls /data/media` |
| Stale image after replace | Browser/Cloudflare/Next optimizer cached same URL | Upload new media and update reference; purge direct URLs; wait TTL |
| Sharp load error in container | Native binary mismatch on Alpine | Match sharp version/build to image; test upload + `/_next/image` in the built image |
| Disk full | Media growth or logs | Clean logs, prune backups, expand disk; do not delete media without backup |
| Media missing after VPS loss | No off-site backup or bad restic password | Restore from restic; drill regularly |

## 10. Migration path if the site later grows beyond one VPS

Local media pins the app to one VPS/shared filesystem. If a second server or object storage is needed later:

1. Write an ADR superseding ADR-0001.
2. Choose storage (Payload S3 adapter with private bucket + CDN in front, or a shared volume on a second server).
3. Migrate files preserving URLs (or add redirects), update Payload config and `afterRead`, purge caches, keep a rollback copy on local disk until verified.
4. Update backup procedure: bucket versioning/lifecycle plus DB dumps; restic may still be used for DB and non-bucket data.
5. Test uploads, resizing, serving, and restore before cutover.

Do not add the S3 adapter in v1.
