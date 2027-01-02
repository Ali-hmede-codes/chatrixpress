# 04 - Data model and content lifecycle

**Status:** Decided.
**Verify at build:** Payload field option names, `indexes` syntax, auth cookie options, upload options, plugin-generated fields/collections, and migration output against current Payload 3.x docs/source.

## 1. Collections and globals overview

| Kind | Slug | Label (Arabic) | Purpose |
| --- | --- | --- | --- |
| Auth collection | `users` | المستخدمون | Staff accounts; roles `admin` and `author` |
| Upload collection | `media` | الوسائط | Local images, generated sizes, alt/caption/credit |
| Upload collection | `videos` | الفيديوهات | Directly uploaded article videos (MP4/WebM/Ogg) |
| Collection | `categories` | التصنيفات | Nested categories (Nested Docs) |
| Collection | `tags` | الوسوم | Managed hashtags/keywords; unique Arabic slug + normalized `key`; optional tag hubs |
| Collection (drafts/versions) | `articles` | المقالات | News articles, the core content |
| Collection (drafts/versions) | `pages` | الصفحات | About, contact, privacy, other static pages |
| Collection (plugin) | `redirects` | التحويلات | Admin-managed redirects |
| Collection (plugin) | `search` | البحث | Search index, published articles only |
| Collection (plugin) | `forms` | النماذج | Form Builder forms; contact form |
| Collection (plugin) | `form-submissions` | إرسالات النماذج | Contact form submissions |
| Collection | `webhooks` | الربط الخارجي | Receiving systems for breaking news, new articles and news briefs; admin-only, encrypted signing key ([`25-webhooks.md`](25-webhooks.md)) |
| Collection | `webhook-deliveries` | سجل الإرسال | Server-written delivery log, admin read only, kept 30 days |
| Collection | `news-briefs` | موجزات الأخبار | Server-written briefs, each with its own copy of the headlines; hidden in the admin, kept 30 days |
| Collection | `stories` | القصص | Stories with 1 to 10 picture or video slides, a homepage time and a show/hide switch ([ADR-0039](adr/0039-stories.md)) |
| Collection | `campaigns` | الإعلانات | The site's own ads: picture, link, start and end date, places; guests can read only running or soon-starting ones ([`26-ads.md`](26-ads.md)) |
| Upload collection | `campaign-images` | صور الإعلانات | Ad pictures, apart from the media library; at least 50px per side; stored in `campaigns/` inside the media folder |
| Global | `homepage` | الصفحة الرئيسية | Top layout, automatic newest top lead, trending section/pins, automatic category sections/exclusions, breaking toggle |
| Global | `breaking-news` | الأخبار العاجلة | Newest-first manual headlines, breaking or normal, with an optional link and one optional image or video; quick-add, 24-hour expiry, no article required |
| Global | `news-brief` | موجز الأخبار | Automatic brief of «عاجل» headlines: on/off, words, interval, item limit, homepage position, webhook switch ([ADR-0038](adr/0038-automatic-news-brief.md)) |
| Global | `header` | الترويسة | Logo, navigation |
| Global | `footer` | التذييل | Footer columns/links, copyright, social |
| Global | `monetization` | إعدادات الإعلانات | Main ads switch, the chosen network (none, AdSense, optAd360), its codes and places, ads.txt lines |
| Global | `site-settings` | إعدادات الموقع | Site name, description, logo, favicon, default OG, organization info, optional policy URLs |
| Global | `design-settings` | إعدادات التصميم | Curated preset, optional custom primary/secondary colors, font pairing, density, header style, card style |
| Global | `feature-flags` | مزايا الموقع | Optional module switches; product flags, never security |
| Internal | `payload-jobs`, `payload-preferences`, `payload-locked-documents`, `payload-migrations`, sessions | - | Owned by Payload; do not build admin UI for these |

Optional feature collections/fields (for example `tags`, `articles.tags`, `trending`, `trendingUntil`) remain in the database schema even when their flag is off, so toggling a feature never loses data. Schema ownership and the add/remove contract are in [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md).

Template collections `posts`, `pages`, `categories`, `media`, `users` become `articles`, `pages`, `categories`, `media`, `users`. Remove unused template collections/globals/blocks after confirming no dependency.

## 2. Shared conventions

- **IDs:** Payload's default PostgreSQL numeric IDs. The article ID is part of the public URL and must be stable.
- **Status:** collections with drafts get Payload's `_status` (`draft` | `published`). Public reads always filter/kill drafts via access control, never by trusting a `draft` query parameter. Guest REST/public reads also require `publishedAt <= now`, so a future-dated published row is not public early.
- **Dates:** Payload date fields store timestamps; ISO 8601 UTC in APIs and `<time datetime>`. Display via `SITE_TIMEZONE` env with Gregorian calendar and Western digits.
- **Admin labels:** every collection, global, field, and enum label has an Arabic label. Payload's own admin strings come from official Arabic translations.
- **Publishing requires completeness:** required fields are enforced when publishing. Drafts may be incomplete. Verify Payload draft validation behavior at build; add an explicit publish validation hook if Payload allows publishing incomplete drafts.
- **Indexes:** declared on fields (`index: true`) and compound collection `indexes`. Do not hand-create indexes outside migrations. Every index must be justified by a known query.
- **No localization fields:** content is Arabic only. No multi-language content in v1.
- **Hooks live with collections**; pure helpers live in `lib`; Cloudflare purge is a shared hook utility.
- **Feature modules:** optional collections, fields, globals, and hooks live in `src/features/<key>/` and are registered explicitly; shared code stays feature-neutral ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)).
- **Feature flags never change schema or authorization:** they hide public surface only.

## 3. `users`

Auth collection.

### Fields

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | text | yes | Display name; shown on articles as `authorName`; max 120 |
| `role` | select (`admin`, `author`) | yes, default `author` | Field access: update admin only; read admin or self. Never accept a role from public sign-up. |
| `jobTitle` | text | no | Admin or own-user update; public author title (e.g. مراسلة سياسية); max 120; rendered on author pages/cards/article author rail |
| `bio` | textarea | no | Admin or own-user update; public short biography; max 600; rendered on author pages/cards/article author rail |
| `avatar` | relationship `media` | no | Admin or own-user update; public author portrait; indexed relationship; optional, initials fallback in UI. Authors can upload a new media file from the relationship picker |
| email/password/sessions/lock fields | Payload auth built-ins | built-in | Managed by Payload auth |

### Auth config (verify exact keys at build)

- `useSessions: true` (Payload default; required so sessions can be revoked)
- `tokenExpiration`: 8 hours (`28800` seconds) default; owner may shorten to 2 hours. Re-login is acceptable for a small staff.
- `maxLoginAttempts: 5`, `lockTime: 15 * 60 * 1000` (15 minutes)
- `cookies`: `sameSite: 'Lax'`, `secure: true` in production (false only for local HTTP dev), custom `cookiePrefix` e.g. `chatrixpress`
- `cookiePrefix`: `chatrixpress` (must match Cloudflare bypass expression; configurable via env only if carefully documented)

No public sign-up page. Create access: admin, **or** bootstrap mode when zero users exist (so Payload's first-user screen can create the first admin). Verify whether Payload's first-user endpoint bypasses collection create access; keep the "zero users" condition as a safe fallback. The first created user must have `role: 'admin'`: a `beforeChange` hook sets admin when user count is zero. Test from a fresh database.

### Access

| Operation | Rule |
| --- | --- |
| `create` | Admin, or anyone only while the users table is empty (bootstrap). No other self-registration. |
| `read` | Admin: all. Author: own user only. Public REST: none (`/api/users` denied). Server-only public author helpers use a narrow `publicAuthorLookup` Local API context and project only `id`, `name`, `jobTitle`, `bio`, `avatar`. |
| `update` | Admin: all. Staff: own user only, including public profile fields (`name`, `jobTitle`, `bio`, `avatar`, plus own email/password). `role` field update is admin-only; a non-admin cannot elevate self or others. |
| `delete` | Admin only, and never allow deleting the last admin (validate in a hook). |
| `admin` | Any authenticated staff user (admin or author). |

### Hooks

- `beforeChange`: on create, if zero existing users, force `role = 'admin'`. Reject non-admin attempts to change `role` even if field access is misconfigured (defense in depth).
- `beforeDelete`: reject deleting the last remaining admin.
- `afterChange` / `afterDelete`: when public profile fields change, purge `/`, `/authors`, `/sitemap.xml`, the old/new author page and authored article pages. Login/session-only updates do not purge.

## 4. `media`

Upload collection, local storage.

### Upload config

| Option | Value |
| --- | --- |
| `staticDir` | `process.env.MEDIA_DIR || '/data/media'` in production (must be the mounted persistent directory) |
| `mimeTypes` (UI hint) | JPEG, PNG, WebP, AVIF |
| `limits.fileSize` | 10 MiB (`10 * 1024 * 1024`) |
| `requestSizeLimit` | 12 MiB (multipart overhead included) |
| `files` limit | 1 per request |
| `focalPoint` | `true` |
| `pasteURL` | `false` (no remote URL fetching) |
| `adminThumbnail` | `thumbnail` |
| crop | Allow admin cropping for image sizes where useful (verify current options) |

`mimeTypes` is a picker restriction, not security. A `beforeValidate`/`beforeOperation` hook inspects the uploaded file with `sharp` and rejects anything whose actual format is not JPEG, PNG, WebP, or AVIF. Reject SVG, GIF, PDF, HTML, archives, and unknown types. Reject images larger than 10 MiB or with dimension > 10,000 px or < 200 px. Reject animated/multi-page formats (sharp metadata pages > 1).

### Image sizes

Use the template sizes as a starting point. Exact variant names are referenced in frontend helpers; do not hard-code filenames.

| Name | Width / height | Use |
| --- | --- | --- |
| `thumbnail` | 300 wide | Admin thumbnails |
| `square` | 500 x 500 | Cards/avatars if needed |
| `small` | 600 wide | Small cards |
| `medium` | 900 wide | Standard cards, body images |
| `large` | 1400 wide | Article hero on mobile/tablet |
| `xlarge` | 1920 wide | Article hero desktop |
| `og` | 1200 x 630 | Social share fallback |

- Do not enlarge small originals; sizes that would require enlargement may be absent. The frontend image helper must fall back to the largest available size or original.
- Keep the original format for Payload-generated sizes; Next/Image handles WebP conversion at request time (AVIF deferred until Cloudflare caching behaviour is verified). If build-time conversion is later enabled in Payload, update the frontend helper and tests.
- Test `sharp` output inside the final Alpine standalone container, not only locally.

### Fields

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `alt` | text | yes | Arabic alt text; max 200 |
| `caption` | text | no | Optional caption; max 300 |
| `credit` | text | no | Photo credit; max 160 |
| built-ins | filename, mimeType, filesize, width, height, sizes, url | auto | Payload |

### Access

| Operation | Rule |
| --- | --- |
| `read` | Public (needed for published pages and media files) |
| `create` | Any authenticated staff (admin or author) |
| `update` | Admin only |
| `delete` | Admin only |

Authors can upload images and use them. They cannot edit/delete the shared media library. If an author needs a different image, they upload a new one.

### Hooks

- Validate actual image format/dimensions with sharp.
- `afterRead`: because `serverURL` is set (for CSRF/auth correctness), Payload's local file URLs are absolute. Normalize `url` and each `sizes[*].url` to root-relative paths (`/api/media/file/...`) for rendering. Keep an `absoluteMediaUrl()` helper for metadata/JSON-LD. Verify exact output shape at build.
- `afterChange`/`afterDelete`: purge the file URLs from Cloudflare when a file is replaced or deleted (admin-only). Do not purge on creation (new URL).
- **Operational rule:** to change a published image, upload a new media record and swap the reference. Replacing file contents under the same URL can leave Next/Cloudflare optimized copies stale. The admin workflow and runbook state this rule.

### Direct video uploads: `videos` collection (ADR-0010)

- Local upload collection stored under the media root in a `videos/` subfolder, so the existing media backup covers it. Accepted types: MP4, WebM, and Ogg video (Theora). Maximum 200 MiB. No transcoding, compression, or generated thumbnails.
- A `beforeValidate` hook checks real container signatures (not the client MIME or extension) and the size, then replaces the stored MIME with the detected type. MP4 with QuickTime or audio-only M4A brands and audio-only Ogg are rejected.
- Fields: `title` (optional; auto-filled from the filename when empty), plus Payload upload metadata (`url`, `filename`, `mimeType`, `filesize`). Access: public read, staff create, admin update/delete. A delete guard blocks removing a video still used as an article hero `videoFile`.
- Files are served at `/api/videos/file/{filename}` with byte-range support from Payload's local file handler, long-lived cache headers, and `X-Content-Type-Options: nosniff`.

## 5. `categories`

Uses Payload Nested Docs plugin (`parent` + `breadcrumbs`).

### Fields

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | text | yes | Arabic category name; max 80 |
| `slug` | text | yes, unique, indexed | URL segment; Arabic allowed; generated from title if empty; reserved: `page` |
| `description` | textarea | no | Optional category description for category page/meta; max 300 |
| `navOrder` | number | no | Optional header/menu position; lower values sort first, then creation time. Used for root and child category menus. Added by migration `20261222_124445_add_header_categories_and_nav_order`. |
| `parent` | relationship `categories` | no | Added by Nested Docs; admin only? Category writes are admin-only anyway |
| `breadcrumbs` | array | auto | Added by Nested Docs; used for URL and breadcrumb UI |

No drafts for categories in v1. An admin creates/renames/removes them directly.

### URL and tree helpers

- Category public path = `/category/` + slugs from root to node, e.g. `/category/أخبار/سياسة`.
- Slug is globally unique in v1 (simpler routing and validation). Duplicate slugs across different parents are rejected.
- A category page shows published articles assigned to that category **and all descendant categories**. Descendants are computed in memory from the small category list loaded per request; no recursive SQL in page code.
- `page` is reserved because pagination URLs use `/category/{path}/page/{n}`.
- Changing a category's slug or parent changes its URL and the URLs of its descendants. Auto-redirect creation is a **Should** item; if not implemented, the runbook requires the admin to add redirects for old category paths before/at the same time as the change. Tests cover this runbook.

### Access

| Operation | Rule |
| --- | --- |
| `read` | Public |
| `create` / `update` / `delete` | Admin only |

### Hooks

- Generate slug from title when empty; validate slug format and reserved word.
- On update/delete: call `purgeEverything()`. Since the header navigation is now derived from categories across every public page, category create/rename/move/order/delete must clear all cached HTML (which also covers old/new category paths, home, and sitemaps).
- The Nested Docs plugin handles updating descendants' breadcrumbs when a parent changes (verify).

## 6. `tags`

Managed hashtags/keywords collection (feature module `tags`, flag `tags`; full specification in [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md)). Replaces the original free-text article tags. No drafts or versions.

### Fields

| Field | Type | Required | Index | Notes |
| --- | --- | --- | --- | --- |
| `title` | text | yes | no | Display name without `#`; max 60; trimmed; collapse whitespace; strip typed leading `#` |
| `slug` | text, unique | yes | unique | Arabic-first slug from title via `slugifyArabic`; max 100; reserved: `page`; auto-generated on create with `-2`, `-3` collision suffix; after create editable by admin only |
| `key` | text, unique, hidden | yes | unique | Server-set `normalizeArabic(title)`; blocks spelling duplicates (`أخبار` / `اخبار`, `مدرسة` / `مدرسه`); no client writes |
| `description` | textarea | no | no | Max 300; shown on tag hub; non-empty description is one of two indexability gates |
| `aliases` | text, hasMany | no | no | Max 10, each max 40 chars; search-only alternate spellings; never displayed, no pages |

### Access

| Operation | Rule |
| --- | --- |
| `read` | Public |
| `create` | Any authenticated staff (admin or author); server sets `key`, generates/normalizes `slug` |
| `update` | Admin only |
| `delete` | Admin only; rejected while any article (main row or version) references the tag |

### Hooks and URL

- `beforeValidate`/`beforeChange`: cleanup title/aliases, set `key`, generate/validate `slug`, reject duplicate `key`/slug with Arabic message; title change never auto-changes an existing slug.
- `beforeDelete`: reference guard across articles (and versions if practical; document residual test coverage).
- `afterChange`/`afterDelete`: update/delete calls `purgeEverything()` (log failures, never throw). Tag title/alias changes trigger a targeted search resync of affected articles (`resyncArticlesForTag(tagId)`) or documented admin reindex fallback. Create purges nothing.
- URL: `/tag/{encodedSlug}` and `/tag/{encodedSlug}/page/{n}` (page 1 never `/page/1`), exposed only when `tags` and `tagPages` flags are on. Indexable only when `description` is non-empty AND the tag has at least 3 published articles; otherwise `noindex, follow` and excluded from sitemap.
- Article relationship: `articles.tags` → `relationship` to `tags`, `hasMany`, max 10, duplicates rejected, IDs validated. Authors may assign/create tags; they cannot update/delete tag documents.

## 7. `articles`

Core news collection, adapted from template `posts`.

Text limits live in `backend/src/lib/article-limits.ts`. The editor shows each box's maximum, a live count and an error with the extra text. Drafts may be saved over a limit; publishing is refused, except for live text that was not changed.

### Fields

| Field | Type | Required | Index | Admin placement | Notes |
| --- | --- | --- | --- | --- | --- |
| `title` | text | yes (on publish) | no | main | Headline; max 60; H1 on page |
| `slug` | text | yes (on publish) | yes | sidebar | Arabic-first slug via `slugifyArabic()` (Arabic letters preserved, never transliterated; max 100; fallback `news`); auto from title on create if empty; editable by staff with article edit access; not unique because the ID disambiguates; old slugs 308 by ID |
| `excerpt` | textarea | no (auto) | no | main | Short summary; max 200; used in cards/meta fallback. When empty, derived from the first 200 characters of the body before SEO autofill. |
| `coverImage` | upload `media` | yes (on publish) | no | main | Article hero and OG fallback; direct upload/select from the media library. Pictures only (JPEG, PNG, WebP, AVIF). Drafts may be saved without it |
| `coverCaption` | text | no | no | advanced tab | Displayed under hero; max 300 |
| `videoFile` | upload `videos` | no | no | main | Optional uploaded article video; preferred over `videoUrl` when present |
| `videoUrl` | text | no | no | advanced tab | Optional external video link: YouTube, Vimeo, or direct HTTPS MP4/WebM/Ogg. Validated in `beforeChange`; used when no uploaded `videoFile` is set. The same source can be inserted inside the body via the `videoEmbed` Lexical block. |
| `videoTitle` | text | no | no | advanced tab | Optional video caption/player title; max 160 |
| `content` | richText (Lexical) | yes (on publish) | no | main | See editor features below |
| `category` | relationship `categories` | yes (on publish) | yes | sidebar | One primary category. Editors choose a leaf or any level. |
| `tags` | relationship `tags`, `hasMany`, max 10 | no | no | sidebar | Managed hashtags/keywords; deduplicated; rendered as `#` chips; exposed only when `tags` flag is on |
| `articleType` | select (`news`, `analysis`, `opinion`, `interview`) | default `news` | no | sidebar | Staff editable (authors may set on own articles); drives schema subtype and optional label; no separate URL |
| `author` | relationship `users` | auto | yes | sidebar | Server-set to session user on create; editable by admin only; never trust client value |
| `authorName` | text | auto | no | sidebar, read-only | Snapshot of author's `name` at save; public display/byline/JSON-LD source |
| `publishedAt` | date | auto on first publish; admin editable | yes | sidebar | `datePublished`. Set to publish time if empty when first published. Admin can backdate imports. Timezone-aware picker. |
| `featured` | checkbox | default false | yes | sidebar | Admin-only update; used by homepage fallback and search priority |
| `breaking` | checkbox | default false | yes | sidebar | Admin-only update; marks the article urgent in the homepage "على مدار الساعة" ticker if published within window and `breaking` flag on |
| `trending` | checkbox | default false | yes | sidebar | Admin-only update; adds the article to "رائج الآن" by hand (ignored in `auto` mode), never computed from views/likes |
| `trendingUntil` | date | no | yes | sidebar | Admin-only update; optional expiry; if empty active for 48h from `publishedAt` |
| `relatedArticles` | relationship `articles`, `hasMany`, max 3 | no | no | hidden | Legacy manual override. Hidden and no longer writable; existing rows are kept but ignored. Related articles are chosen automatically from published articles by shared tags/category/recency (ADR-0010). |
| `meta` | SEO plugin group | no | no | inline SEO group | `title`, `description`, `keywords`, `image`. On article save these are auto-filled from title, excerpt, tag titles and cover image, and kept in sync while untouched; manual edits are preserved and clearing a field returns it to automatic. See [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md). |
| `_status` | drafts built-in | auto | yes (compound) | sidebar | `draft` / `published` |

`createdAt` and `updatedAt` are automatic. `updatedAt` on the main document is the public `dateModified`; draft saves do not change it.

Field-level access: `featured`, `breaking`, `trending`, `trendingUntil`, `author`, and `authorName` create/update access is admin-only; `publishedAt` is admin-editable and auto-set on publish; `articleType`, `tags`, `videoFile`, `videoUrl`, `videoTitle`, and the SEO `meta` fields are staff-editable on own documents (subject to the author draft-only write guard). `relatedArticles` is not writable by anyone through the API. Admin-only fields use an admin-only visibility condition so authors do not see them in the editor; the `author` and `authorName` fields are hidden from the form and server-set. The `author` relationship field is read-public as an id for bylines; the related user record is not populated for guests. Built-in duplicate creates a draft and field `beforeDuplicate` hooks reset `publishedAt`, `featured`, `breaking`, `trending`, `trendingUntil`, `relatedArticles`, and the SEO overrides (the auto-fill hook then regenerates SEO values from the copied content).

### Rich text (Lexical) features for v1

- Paragraphs, bold, italic, underline, links (internal/external), ordered/unordered lists, checklist, blockquote, H1-H6 headings (article hero is the visible H1; avoid H1 in body), horizontal rule, and **any number of inline media/upload images** using existing `media` documents (Payload's default Lexical Upload feature is enabled). The fixed toolbar exposes formatting, lists, links and the insert/upload menu; typing `/` opens the same command palette. Each inline image renders as a figure using the media doc's alt text and caption. The 19 Dec 2026 HTTP integration test publishes an article with two upload nodes and verifies both render.
- A `videoEmbed` Lexical block (inserted via the fixed toolbar blocks menu or `/` → «فيديو مضمّن») places an uploaded `videos` document or the same validated external video inside the body, with an optional title and caption. The public renderer re-validates the source and uses the click-to-play facade; no arbitrary HTML or iframe is editable or stored.
- No raw HTML block, no scripts, no embeds from untrusted providers.
- Article video is handled by the reviewed `videoFile`/`videoUrl` fields and the `videoEmbed` block, not by raw HTML/iframe content. Uploaded files must pass the video signature/size hook; YouTube/Vimeo embed URLs are constructed server-side from validated IDs; external direct video URLs must be HTTPS.
- RTL direction applies in the editor and renderer. Link URLs validated (`http(s):`, `mailto:`, or site-relative `/...`); reject `javascript:` and `data:`.

### Drafts, versions, scheduling

```ts
versions: {
  drafts: {
    schedulePublish: true,
  },
  maxPerDoc: 20,
}
```

Autosave is optional and not required in v1; skip unless the admin UX needs it. Scheduled publish/unpublish requires the jobs runner described in the architecture doc.

### Access

| Operation | Rule |
| --- | --- |
| `create` | Any authenticated staff member (admin or author). Authors are forced to draft by the write guard. |
| `read` | Admin: all. Author: own documents only (including own drafts and own published documents). Public: `_status = 'published'` only. |
| `update` | Admin: all. Author: own documents only, and **never** when the request intends to publish (`data._status === 'published'` must be denied). The write guard forces author updates to draft-only. Public: none. |
| `delete` | Admin only. |
| `readVersions` | Admin only in v1. Authors do not get the version-history UI. If testing shows authors need version reads to load their own pending drafts, grant own-only version access after verifying the version query constraint; never grant blanket staff readVersions. |

Access code must check `req.user?.role` from the server session, not a client-supplied field. For author reads/updates return a query constraint `{ author: { equals: user.id } }` so list, bulk, and single operations are all restricted.

### Server-side write guard and data hooks

Use Payload hooks with tests. Exact hook names/order must be verified against the installed version.

1. **`beforeOperation` (create/update) — author draft-only guard.**
   - If the request is a non-admin staff user (role `author`) and access is not overridden:
     - For **update**: force the operation to save as a draft (`draft`/`shouldSaveDraft` path) so a published document's live row is not changed. Reject with 403 if the incoming data tries to set `_status: 'published'` or otherwise publish/unpublish/schedule. If the hook cannot reliably force draft mode for updates in the installed Payload version, **fallback** to the official update-access constraint `{ _status: { equals: 'draft' } }` for authors (authors can edit drafts only) and record the change. Do not ship an unsafe middle ground.
     - For **create**: force `_status: 'draft'`; reject attempts to create as published.
   - System operations with no user (jobs, migrations) and admin operations are unaffected. Admin-only scheduled job execution must still work when no user is attached.
   - Test all of: author REST update without `draft=true`; with `draft=true`; with `_status: 'published'`; author schedule request; author publish endpoint; author create with published; author bulk update; author GraphQL (disabled, but test 404/403).

2. **`beforeChange` — author and dates.**
   - On create: set `author = req.user.id` for staff-created docs; ignore any client-supplied author. Set `authorName` from that user's name.
   - On update: ignore `author` changes from authors. Admin may reassign `author`; sync `authorName` from the selected user.
   - If transitioning to published and `publishedAt` is empty, set `publishedAt = new Date()`. Do not overwrite an existing `publishedAt` on normal edits unless admin explicitly changes it.
   - For scheduled publish, verify whether `req.user` is absent and ensure the automatic publish path still sets `publishedAt` if needed.

3. **`beforeValidate` — slug.**
   - If slug is empty, generate from title using `slugifyArabic()` (Arabic preserved; diacritics/tatweel/bidi controls removed; Arabic-Indic digits → Western; Latin lowercased; punctuation → `-`; max 100; fallback `news`).
   - Validate max length and allowed characters (Unicode letters/numbers and `-`).
   - Article slug may repeat across articles because the ID disambiguates; it is indexed but not unique.
   - On update, old slug is still resolvable by ID; a canonical 308 redirect handles the change.

4. **`afterChange` / `afterDelete` — cache purge.**
   - Only act when public output could change: first publish, publish of pending draft, unpublish, delete of a previously published doc, or changes to title/slug/excerpt/content/cover/videoFile/videoUrl/videoTitle/category/tags/articleType/author/featured/breaking/trending/trendingUntil/publishedAt while published (or when a pending draft is published).
   - A pure author draft save or admin draft-only save must **not** purge public URLs.
   - Purge article canonical URL (new and old), home, affected category paths (old and new category + ancestors), affected old/new tag hub URLs (when `tagPages` flag on), `/trending` (when enabled), and both sitemaps. Use the shared Cloudflare utility; failures are logged but do not roll back content.
   - When `authorName` is changed because an admin changed the author, purge the article as well.

### Derived display data

- Reading time: optional (`readingTime` flag), computed from body word count at render time; not stored.
- Hero image: `coverImage`; choose `xlarge`/`large`/`og` variant via helper, fallback to original. Use `priority` only on article hero/main story.
- Category path/breadcrumb: from category tree; article breadcrumb is Home → ancestor categories → primary category → article title.
- Hashtag chips: from populated `tags` relationship; `#` before each title; linked when `tagPages` is on.
- Video: an uploaded `videoFile` document or a `videoUrl` that parses as YouTube/Vimeo/direct media makes the article hero slot show a click-to-play facade using the cover image as poster, and cards/lead show a small "فيديو" marker. Clicking loads the privacy-enhanced embed or native video. Uploaded files use `/api/videos/file/{filename}`.

## 8. `pages`

Static pages with a small layout builder. Drafts and versions enabled for admin preview. Admin-only writes.

### Fields

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | text | yes | Page H1/meta fallback |
| `slug` | text | yes, unique, indexed | Top-level path `/{slug}`; Arabic allowed; reserved list enforced |
| `layout` | blocks | yes | Blocks: `content` (Lexical rich text), `media` (relationship `media` + optional caption), `form` (relationship `forms`). No hero/archive/cta blocks in v1 unless the template makes them free. |
| `meta` | SEO plugin fields | no | Fallback to title/excerpt/site defaults |
| `_status` | drafts built-in | auto | Publish/unpublish by admin |

Reserved slugs: `article`, `articles`, `category`, `tag`, `tags`, `trending`, `stories`, `search`, `admin`, `api`, `next`, `_next`, `sitemap.xml`, `news-sitemap.xml`, `robots.txt`, `favicon.ico`, `page`. Contact, about, privacy-policy are normal pages (not hard-coded routes). The form block requires the `contactForm` flag when rendered.

Versions: `drafts: true`, optional `schedulePublish` for pages (not required but supported by same runner), max 20.

### Access

| Operation | Rule |
| --- | --- |
| `read` | Admin: all. Public: published only. Authors: no admin access; public read applies if they visit the public URL. |
| `create` / `update` / `delete` / `readVersions` | Admin only |

### Hooks

- Validate slug against reserved list and allowed characters.
- `afterChange`/`afterDelete`: purge page URL (old and new), home (if linked), sitemaps.
- Layout block `form` must reference an existing form; public rendering filters nothing since forms are not drafts.

## 9. Globals

All globals: public read; update admin only; Arabic labels. Do not enable drafts unless needed. Header/footer/site-settings/design-settings/feature-flags change layout or behavior across the site, so their save hook calls a **purge everything** for public URLs (rare operation) and logs failures; fallback is the 300-second edge TTL. Homepage saves purge `/` (and `/trending` when trending fields change). Feature flags are product switches, never authorization ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)).

### 9.1 `homepage`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `showBreaking` | checkbox, default true | no | Master switch for manual breaking headlines and article-derived "عاجل" markers when the `breaking` flag is on. Each bar's source select below controls whether its content comes from breaking news, latest articles, or both. |
| `topBarEnabled` | checkbox, default on | no | Shows or hides the animated top **آخر الأخبار** bar; the **على مدار الساعة** box has its own `tickerEnabled`. Migration `20261227_232158_add_top_bar_switch`. |
| `topBarSource` | select, required, default `both` | yes | Source for the animated top **آخر الأخبار** bar: `breakingOnly` (manual breaking headlines only), `latestOnly` (latest articles only), or `both`. Selects the label "الأخبار العاجلة" for breaking-only. |
| `tickerSource` | select, required, default `both` | yes | Source for the **على مدار الساعة** rail: `breakingOnly`, `latestOnly`, or `both`. Added with `topBarSource` by migration `20261223_121600_add_homepage_ticker_sources`. |
| `tickerEnabled`, `tickerTitle`, `tickerStyle`, `tickerOrder`, `tickerLimit`, `tickerHighlightBreaking`, `tickerShowTime` | mixed, all with defaults | no | Look and behavior of the **على مدار الساعة** box (ADR-0032): on/off, title (max 40), `timeline`/`box`/`simple`, `breakingFirst`/`newestFirst`, 3 to 12 rows (default 8), highlight of the newest breaking item, time. Added by migration `20261225_145417_add_ticker_box_settings`. |
| `topLayout` | select, required, default `leadListCards` | yes | `leadListCards` = reference top design: main story as the large feature, three secondary rows, four cards below. `classic` = old main hero + "على مدار الساعة" ticker rail + "أخبار أخرى" strip. The animated top news bar remains in both. Added by migration `20261219_134729_add_homepage_top_layout`. The top lead stories are automatic (newest published articles from all categories, up to 8); the removed manual `mainStory` / `secondaryStories` controls and their stored data were deleted by migration `20261220_194827_remove_homepage_manual_top_stories`. |
| `showTrending` | checkbox, default true | no | Show the "رائج الآن" section when `trending` flag on and items exist |
| `trendingMode` | select `mixed` / `auto` / `manual`, default `mixed` | yes | How "رائج الآن" is filled, on the homepage and `/trending` (ADR-0034) |
| `showStories` | checkbox, default true | no | Shows the stories row at the top of the homepage. Also needs the `stories` flag |
| `trendingStories` | relationship `articles`, hasMany, max 5 | no | Manual pinned trending list in display order; hidden and ignored in `auto` mode but kept; unpublished skipped; does not require the article's `trending` flag |
| `autoAddSections` | checkbox, default true | no | Adds missing top-level categories as homepage sections on read (header order, up to 8 total). Added by migration `20261223_120311_add_automatic_homepage_sections`. |
| `sections` | array | no | Each row: `category` (relationship, required; may be a parent or child category; content query uses the selected category and its descendants only), `layout` (select, required, default `cards`; one of `cards`, `featureListCards`, `mixedMedia`, `pressPanels`, `videoMosaic`, `documentary`, `podcastCarousel`, and the ten ADR-0042 designs `storyCards`, `storySlider`, `cardSlider`, `specialFile`, `opinion`, `storyRows`, `longReads`, `videoStage`, `numberedList`, `newsGrid`), `limit` (number, default 4, min 2, max 8; used only by `cards`), `title` (text, optional, max 60; the section's own heading, empty = category name), `opinionOnly` (checkbox, default false; only for the `opinion` design, shows only articles of type `opinion`), `showSubcategories` (checkbox, default true; controls child-category chips), `visible` (checkbox, default true; false hides the section from readers and keeps its settings), optional `sideCategoryOne` / `sideCategoryTwo` (relationships, shown for `pressPanels`). Order in array = display order. Auto-added root rows use `cards`, limit 4, subcategories on. Removing any row while auto mode is on adds its category to `excludedSectionCategories`, so it will not be auto-added again. New designs automatically use fixed article counts (`autoItems`) and ignore the stored `limit`; see `src/features/homepage-sections/layouts.ts`. |
| `excludedSectionCategories` | relationship `categories`, hasMany | no | Durable exclusion list for automatic sections. Populated when a section row is removed; removing a category here re-enables auto-add, and manually adding it as a section row removes it from this list. |

Fallbacks: top main = newest published article from any category, skipping an active breaking article for the main/secondary slots so it is not repeated against the ticker highlight (the newest is still used if everything is breaking). Secondary = next newest published articles, excluding main and active breaking IDs. Trending follows `trendingMode`: pinned published (max 5), then active flagged (`trending`, within window), then automatically ranked articles that are not already shown in the top block; all de-duplicated. Sections with zero published articles are skipped. Breaking = published, `breaking=true`, `publishedAt >= now - BREAKING_WINDOW_HOURS` (default 24h), sorted newest, max 5.

Hooks: `afterRead` fills missing automatic root-category rows; `beforeChange` reconciles removed rows into `excludedSectionCategories`, removes present categories from that list, and persists auto-added rows; `afterChange` purges `/`, `/trending` (if enabled), sitemaps when trending pins/order change. Changing `autoAddSections` off keeps the current stored rows and stops future auto-adds/exclusion tracking.

### 9.2 `header`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `logo` | relationship `media` | no | Public header logo. Falls back to site name text when empty. |
| `showSiteName` | checkbox, default true | no | When false and a logo exists, the header renders the logo only; without a logo the site name stays visible as fallback. |
| `logoAspectRatio` | select, default `original` | no | Header logo frame: `original` (uses uploaded media width/height), `1:1`, `4:3`, or `16:9`. The image is fitted with `object-fit: contain` so logos are not cropped or stretched. Added by migration `20261223_133519_add_header_logo_display`. |
| `showCategories` | checkbox, default true | no | Automatically add top-level categories (maximum 8, remainder in **المزيد**) with recursive child dropdowns. Added by migration `20261222_124445_add_header_categories_and_nav_order`. |
| `categoriesPosition` | select, default `after` | no | `after` manual links, `before` manual links, or `only` automatic categories. |
| `navItems` | array | no | Manual additional links: `label` (text, Arabic), `url` (text, site-relative or https), `newTab` (checkbox). Max 8. Links matching automatic category paths are hidden while categories are enabled. |
| `showSearch` | checkbox, default true | no | Show search link/button |

Hook: purge everything. Categories are read from the categories collection at request time; the header global no longer needs category links repeated in `navItems`. See `src/lib/header-nav.ts` for ordering, the 8-item cap, and duplicate-link hiding.

### 9.3 `footer`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `showCategories` | checkbox, default true | no | Lists all main categories automatically, in header order |
| `showPages` | checkbox, default true | no | Lists all published pages automatically, plus `/trending` (when its flags are on) and `/authors` (when there are public authors) |
| `hiddenPages` | relationship `pages`, hasMany | no | Published pages to leave out of the footer. Added with the two switches by the `add_automatic_footer` migration |
| `columns` | array | no | Extra links: `title`, `links` array (`label`, `url`, `newTab`); max 4 columns, 8 links each. Links that repeat an automatic one are hidden (`src/lib/footer-nav.ts`) |
| `copyright` | text | no | Arabic copyright line |
| `socialLinks` | array | no | `platform` (text/select e.g. facebook, x, telegram, youtube, instagram, whatsapp), `url` (https only) |

Hook: purge everything.

### 9.4 `site-settings`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `siteName` | text | yes | Used in titles, Organization/WebSite JSON-LD, news sitemap publication name |
| `siteDescription` | textarea | yes | Default meta description / Organization description |
| `authorsCanPublish` | checkbox | default false | Lets authors publish their own articles without review (ADR-0037) |
| `logo` | relationship `media` | no | NewsMediaOrganization/WebSite logo; fallback text treatment; required asset before launch for Google News/Discover signals |
| `favicon` | relationship `media` | no | Optional custom browser/admin/install icon. Must be a square PNG at least 192×192 (512×512 recommended). Empty → shipped أثر LINE icon set. |
| `defaultOgImage` | relationship `media` | no | Fallback share image; if none, pages without images omit og:image or use generated static default (owner supplies) |
| `organizationName` | text | no | Legal/organization name for JSON-LD; default `siteName` |
| `organizationSameAs` | text hasMany | no | Verified official social/profile URLs (https) for NewsMediaOrganization `sameAs` |
| `contactEmail` | text | no | Public contact email / editorial `ContactPoint`; only if owner wants it public |
| `publishingPrinciplesUrl` | text | no | Optional https URL for NewsMediaOrganization `publishingPrinciples` |
| `correctionsPolicyUrl` | text | no | Optional https URL for NewsMediaOrganization `correctionsPolicy` |
| `mastheadUrl` | text | no | Optional https URL for NewsMediaOrganization `masthead` |

Policy URLs are validated `https://` and omitted from JSON-LD when empty. No separate `twitterHandle` field in v1.

Hook: purge everything + sitemaps.

### 9.5 `design-settings`

Feature-core admin settings (see [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md)). No drafts. Public read, admin-only update; save calls `purgeEverything()`. Allowlisted values plus optional custom brand colors; no CSS/HTML/font uploads; no public dark mode.

| Field | Type | Default | Options |
| --- | --- | --- | --- |
| `preset` | select | `classic` | `classic`, `modern`, `bold` |
| `primaryColor` | text, optional | empty (use preset) | custom `#RRGGBB`; overrides `--color-primary`; validated for contrast |
| `secondaryColor` | text, optional | empty (use preset) | custom `#RRGGBB`; overrides `--color-accent`; validated for contrast |
| `fontPairing` | select | `sans` | `sans` (Alexandria, with Noto Sans Arabic for article text), `kufiHeadings` (Noto Kufi Arabic headings + Noto Sans Arabic body) |
| `density` | select | `comfortable` | `comfortable`, `compact` |
| `headerStyle` | select | `standard` | `standard`, `centered` |
| `cardStyle` | select | `flat` | `bordered`, `elevated`, `flat` |

Tokens live in `src/design/presets.ts`. Custom colors override the preset's primary/accent tokens only when they are valid `#RRGGBB` values and meet 4.5:1 contrast against the preset background/surface; otherwise the preset color is used. Components consume CSS variables plus `data-density`, `data-font-pairing`, `data-header-style`, `data-card-style` attributes. Saves call `purgeEverything()`. The schema change for custom colors and section subcategory visibility is migration `20261220_182044_add_section_subcategories_and_custom_colors`.

### 9.6 `feature-flags`

Public read, admin-only update; no drafts. Stores one checkbox per optional module (keys and behavior in [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)): `search`, `contactForm`, `tags`, `tagPages`, `breaking`, `trending`, `trendingPage`, `relatedArticles`, `shareButtons`, `readingTime`; all default `true`.

- `beforeChange` validates flag dependencies: cannot enable `tagPages` while `tags` is off; cannot enable `trendingPage` while `trending` is off; cannot disable `tags` while `tagPages` is on; cannot disable `trending` while `trendingPage` is on. Arabic error messages.
- `afterChange` calls `purgeEverything()` and logs failures; never throws into save.
- Flags hide public routes/slots/sitemap/schema entries only; they do not change access control or drop schema/data. Non-toggleable core: articles, auth/roles, media, categories, pages, layout globals, redirects, SEO/sitemaps/robots, scheduling, purge, backups.
- Adding a flag means updating the global, module manifest, registry, tests, docs, and purge behavior together.

### 9.7 `breaking-news` (single quick-headline source for breaking bar + ticker)

| Global | Purpose | Fields | Behavior |
| --- | --- | --- | --- |
| `breaking-news` | **الأخبار العاجلة** admin page | `items` array; each row `headline` (required, max 220), optional `url` (site-relative `/...` or `https://`), `breaking` (checkbox, default true; false is a normal headline), optional `image` (upload `media`) or `video` (upload `videos`), and a server-managed `addedAt` timestamp. A YouTube, Vimeo or direct video `url` counts as the video when no file is uploaded (ADR-0035). The raw array is hidden from the default admin form; the custom **إدارة الأخبار العاجلة** block is the single UI. | Staff update, public read. The single block adds rows via `POST /api/breaking-news/quick-add`, edits via `POST /api/breaking-news/quick-update`, and deletes via `POST /api/breaking-news/quick-delete`; all three endpoints allow any authenticated staff member (admin or author), save immediately without the global Save button, and reload the saved document. Add and update accept `headline`, `url`, `breaking`, and the id of an uploaded `image` or `video` (not both); an update keeps `breaking`, `image` and `video` when they are left out, and `null` removes a file. Rows are newest-added first in admin/API/public output. The same rows appear in bars whose source includes breaking news, with the "عاجل" marker when `breaking` is true, without needing an article; they respect the `breaking` feature flag and `homepage.showBreaking`. Each row expires after 24 hours: after-read filtering hides expired rows immediately, and the scheduled `pruneExpiredBreakingNews` task removes them from storage within 5 minutes. The bars then append article-derived latest/breaking rows according to their source. Empty array leaves article behavior unchanged. |

The global lives under **المحتوى** and has `admin.hideAPIURL`, admin-only edit access, and a homepage-only Cloudflare purge hook. URLs are validated on save with `isSafeNavUrl` and re-checked when normalized for render; unsafe/missing URLs simply render as text. The quick-headline globals were added by migration `20261219_142213_add_quick_news_globals`; the separate ticker page was merged into this single source by migration `20261219_173441_merge_ticker_into_breaking_news` (dropping `news_ticker` / `news_ticker_items`). The `breaking`, `image` and `video` columns were added by migration `20261228_134148_add_breaking_news_media`; existing rows stay breaking, and deleting a file sets its column to null. The 24-hour expiry timestamp was added by migration `20261220_190741_add_breaking_news_expiry` with existing rows backfilled from the global `updatedAt`. The homepage top/ticker layout migration is `20261219_134729_add_homepage_top_layout`.

## 10. Plugin collections

### 10.1 `redirects` (Redirects plugin)

- Plugin default fields (`from`, `to`, `type`) as provided at build time; labels in Arabic.
- Access: **admin only** for read/create/update/delete at the REST/admin layer. The public resolver must not read redirects with `overrideAccess: true`. Instead, implement a server-only `findRedirectByFrom(path)` helper using Local API with `overrideAccess: false`, `user: null`, and a server-only `context` flag (e.g. `{ redirectResolver: true }`). The redirects `read` access function allows `req.user?.role === 'admin'` **or** (`req.context?.redirectResolver === true` and it is a direct lookup by `from`). REST/GraphQL requests cannot set Local API `context`; verify this in installed Payload. The resolver returns only the single matching redirect and never exposes the list. If the plugin's read access cannot be overridden this way, alternative: make the redirects collection publicly readable (it contains only public URL mappings) and record the change in `05-permissions.md`; never use broad `overrideAccess: true` in public routes.
- Validation:
  - `from` must start with `/` and not be a reserved/unsafe path; reject `/admin`, `/api`, `/next`, `/_next`.
  - `to` must be a site-relative path starting with `/` (not `//`) or an absolute `https://` URL. Reject `javascript:`, `data:`, protocol-relative `//`, and credentials in URLs. External redirects only if the admin explicitly needs them; keep same-origin preferred.
  - Avoid duplicate `from` entries and self-redirects. Detect simple loops at save (`from === to`), and the resolver limits redirect hops to 1.
- Hook: on create/update/delete, purge the old/new `from` URL in Cloudflare.
- Full URL changes for pages/categories/tags are added here by admin (or by optional auto-redirect hooks if implemented). Old `/articles/...` imports can be added as rows to `/article/...`.

### 10.2 `search` (Search plugin)

Generated by `@payloadcms/plugin-search`.

- `collections: ['articles']`
- `syncDrafts: false` (never index drafts)
- `deleteDrafts: true` (verify behavior when an article is unpublished/deleted)
- `searchOverrides`: add normalized fields `titleNorm`, `excerptNorm`, `contentNorm`, `tagsNorm` (text, indexed? see search doc), customize admin labels; hide search collection from authors.
- `beforeSync`: build normalized fields using `normalizeArabic()` on title, excerpt, plain text extracted from Lexical body, tag titles + aliases, and author/category names if searchable. Store `doc` relationship to the article, plus `priority` (`featured ? 10 : trending ? 5 : 1`; verify exact plugin signature in [`08-arabic-search.md`](08-arabic-search.md)). `originalDoc.tags` may arrive as IDs; fetch tag titles/aliases before normalizing.
- Access: admins read the whole index; guests read only rows whose `publishedAt` is due (only published articles are indexed). Create/update/delete admin/system only.
- Query path: `/search` server page queries the `search` collection with normalized query tokens. Reindex command exists (Payload search plugin reindex; verify exact command). Tag title/alias updates require targeted resync or reindex (see [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md)).
- Payload's public `search` collection REST route remains at `/api/search` (blocked by robots, not linked; exposes only published article text). The optional normalized JSON search endpoint is at `/api/site-search` so it does not shadow that collection route.

### 10.3 `forms` and `form-submissions` (Form Builder plugin)

- Plugin config: `fields: { payment: false, upload: false }`; keep text, textarea, email, select, checkbox/consent, etc. Contact form in seed: name, email, subject, message, consent checkbox. No uploads, no payment.
- `forms`: public read (needed to render contact form), admin-only create/update/delete. Authors hidden from admin.
- `form-submissions`: public `create` with validation; admin-only `read`, `update`, `delete`. Authors cannot read submissions.
- Submissions are stored indefinitely in v1; add a retention/cleanup note to backlog (not required at launch).
- Spam/abuse controls: Cloudflare rate limiting on submission path, Caddy body size cap, max field lengths, required consent, and server-side validation. No CAPTCHA/Turnstile in v1; add only if spam appears.
- Email notifications: optional. Default is stored submissions in admin. If the owner enables notifications, add the official Payload email adapter package and SMTP env, then update the env and security docs. Do not install an email package before needed.

### 10.4 Staff preview flow

- Admin preview URL: Payload `admin.preview` on `articles` and `pages` builds `/next/preview?secret=...&path=...` from the saved document's canonical path. The link is generated server-side for authenticated staff; the secret is read from `PREVIEW_SECRET` and never exposed on public pages.
- `/next/preview` requires both the preview secret and an authenticated staff session (`payload.auth`), parses only same-origin article/page targets, and reads the target with `overrideAccess: false` as that user. It then enables Next draft mode and redirects to the canonical path built from the stored document (never the raw query path, preventing open redirects).
- Articles/pages render the latest draft only when draft mode is on and the session user can read it. Author A cannot preview author B's draft; admins can preview any. Draft responses carry `noindex, nofollow` metadata/headers and `Cache-Control: private, no-store`, drop JSON-LD, and show a preview banner. `/next/preview/exit` (POST) disables draft mode and validates the return path.

## 11. Database indexes

Goal: fast listing for anonymous cache-miss renders. Indexes are created through Payload config and migrations, then verified with `EXPLAIN` on real queries.

| Table / query | Index | Reason |
| --- | --- | --- |
| `articles.slug` | single index | slug validation/debug; canonical route primarily uses ID |
| `articles.author` | single index | author ownership access constraint and admin lists |
| `articles.category` | single index | category filter |
| `articles.publishedAt` | single index | sorting, news sitemap window |
| `articles._status + publishedAt` | compound | latest published articles |
| `articles._status + category + publishedAt` | compound | category listings sorted by date |
| `articles._status + featured + publishedAt` | compound | homepage featured fallback |
| `articles._status + breaking + publishedAt` | compound | breaking markers / ticker query |
| `articles._status + trending + publishedAt` | compound | active flagged trending articles |
| `articles._status + trending + trendingUntil` | compound | trending expiry window listing for `/trending` |
| `tags.slug` | unique index | tag hub route lookup and uniqueness |
| `tags.key` | unique index | spelling-duplicate prevention (race-safe) |
| `articles_rels` (tags relationship) | index on relationship rows | tag page listing + delete reference guard + count (Payload may create relationship indexes; verify `EXPLAIN` and add compound index via migration if missing) |
| `articles_rels` (category/related relationships) | verify Payload defaults | category/related lookups if queries need them |
| `categories.slug` | unique index | route lookup and uniqueness |
| `pages.slug` | unique index | route lookup |
| `users.email` | unique (Payload auth) | login |
| Search normalized fields | evaluate `btree` vs `pg_trgm` GIN | `LIKE '%token%'` cannot use btree; for small corpora sequential scan on `search` is acceptable. Add `pg_trgm` GIN indexes only after measuring and verifying extension availability. |
| Versions tables | Payload defaults | version history and draft reads |
| Jobs tables | Payload defaults | scheduled jobs |

Verify that Payload accepts `_status` in a collection `indexes` array. If not, add the index in a reviewed custom migration and record it. Avoid duplicate single indexes that Payload already creates.

## 12. Content lifecycle (state machine)

```text
                 create (author or admin)
                           |
                           v
                 +-------------------+
                 |  Draft (versions) | <-------- author edits published article:
                 |  no public read   |           creates pending draft version;
                 +-------------------+           live row stays published
                    |          ^
     admin publish  |          |  admin unpublish (live row -> draft)
                    v          |
                 +-------------------+
                 |    Published      | ---> search index sync
                 | public read only  | ---> Cloudflare purge
                 +-------------------+ ---> sitemap/news sitemap update
                    |          |
      author edit   |          | admin delete
      (draft only)  |          v
                    |      Removed (purge old URLs)
                    v
             pending draft version (live unchanged)
```

1. **Create draft:** validation allows incomplete drafts; no public visibility; no search doc; no purge.
2. **Admin publish (now or scheduled):** server-side validation; `publishedAt` set if empty; `_status` published; main row updated; search sync; purge affected URLs (article canonical, old URL if slug changed, home, category + ancestors, affected tag hubs, `/trending` if enabled, sitemaps); sitemaps refreshed.
3. **Author edit of published article:** write guard saves a draft version; main row untouched; public page and search unchanged; no purge.
4. **Admin publish pending draft:** live row updated; purge; search update.
5. **Admin unpublish:** `_status` draft; public read fails; search doc removed; purge old public URLs, listings, affected tag hubs, `/trending` (if enabled), and sitemaps.
6. **Admin delete:** doc removed; search removed; purge old URLs, listings, tag hubs, `/trending` (if enabled), and sitemaps.
7. **Title/slug change while published:** canonical URL changes to `/article/{id}/{new-slug}` (Arabic preserved); old slug requests by same ID redirect 308 to new URL; purge both URLs, plus tag hubs/listings if other fields changed; sitemap updates; no redirect row needed for articles.
8. **Tag metadata change:** admin updates tag → `purgeEverything()` + search resync of affected articles. **Flag/design change:** `purgeEverything()`. Draft-only saves never purge.

## 13. Data integrity and migration notes

- The initial schema is created with a committed Payload migration. Do not rely on dev `push` in production. Do not mix push and migrations on the same database (Payload docs warn about drift). During early development choose one workflow and document any reset.
- Migrations are additive first (add nullable column/table), backfill, then make required/remove. This keeps deploy + rollback safer.
- Seed scripts are dev/test only and must refuse to run when `NODE_ENV=production`. Production first admin uses the first-user screen.
- A pre-deploy dump is required before running migrations. Restore procedure is in [`13-deployment-and-operations.md`](13-deployment-and-operations.md).
- Media files are not in PostgreSQL; a DB restore without the matching media directory is incomplete. Backup/restore pairs both.
- Global defaults (`design-settings` = classic/sans/comfortable/standard/flat; `feature-flags` = all optional flags on) are code defaults applied for missing rows; migrations seed/initialize rows as needed. Soft-disabling a module keeps its schema and data; hard-removing it follows the migration/backup/restore-drill contract in [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md).
