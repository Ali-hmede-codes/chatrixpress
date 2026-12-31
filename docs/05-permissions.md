# 05 - Users, roles, and permissions

**Status:** Decided. Implementation must be verified by negative API tests before any UI polish.
**Related:** [`04-data-model.md`](04-data-model.md), [ADR-0003](adr/0003-author-draft-only-writes.md).

## 1. Roles

Exactly two staff roles, stored in `users.role`:

- **admin** - full control.
- **author** - creates/edits own articles, uploads media/videos, may create and assign tags while writing, can add/edit/delete breaking headlines, can publish, edit and delete their own stories without review ([ADR-0039](adr/0039-stories.md)), and can update their own public profile (name/jobTitle/bio/avatar). No publishing unless the admin turns on `site-settings.authorsCanPublish` ([ADR-0037](adr/0037-optional-author-publishing.md)); no deleting, tag metadata editing/deletion, role escalation, editing another user, or other site management.

Readers are anonymous. There are no reader accounts, no public registration, and no third role in v1.

**Admin UX update (22 Dec 2026, ADR-0020; expanded 23 Dec 2026, ADR-0028):** the
author admin workspace has **المقالات** plus **مساحة الكاتب** links for
**القصص**, **الأخبار العاجلة** and **ملفي الشخصي**. `/admin` still redirects to Articles;
all other admin content routes (including other users) redirect to Articles.
Media/video uploads, category selection, hashtag/tag creation, and adding a new
avatar through the profile relationship picker remain available through their
APIs. The API permission matrix below reflects the expanded author permissions.

## 2. Permission matrix

Legend: `Y` allowed; `N` denied; `Own` own documents only; `Pub` published documents only; `Draft` draft-only save semantics (live published document unchanged).

| Resource / action | Anonymous reader | Author | Admin |
| --- | --- | --- | --- |
| Public pages and article HTML | Pub | Pub | Pub |
| `/admin` panel login | N | Y | Y |
| `users` create | N (except zero-user bootstrap) | N | Y |
| `users` read | N | Own | All |
| `users` update (name/email/password) | N | Own (cannot change `role`) | All |
| `users` update `jobTitle`, `bio`, `avatar` | N | Own (public profile fields editable by their owner) | Y |
| `users` delete | N | N | Y (not last admin) |
| Public author directory/profile (`/authors`, `/author/{id}/{slug}`) | Pub (staff with ≥1 published article; safe projection only) | Pub | Pub |
| `articles` create | N | Y (forced draft) | Y |
| `articles` read drafts | N | Own | All |
| `articles` read published | Pub | Own + Pub via site | All |
| `articles` update | N | Own; draft-only writes unless `authorsCanPublish` is on | All |
| `articles` publish / unpublish / schedule | N | N; Own when `authorsCanPublish` is on | Y |
| `articles` delete | N | N | Y |
| `articles` read version history | N | N (v1 default; see open detail below) | Y |
| Draft preview (`/next/preview`, draft mode) | N | Own article drafts only (no other author's drafts, no pages) | All drafts/pages |
| `articles` change `author` / `authorName` | N | N (server ignores/forbids) | Y |
| `articles` change `featured`, `breaking`, `trending`, `trendingUntil` | N | N (field access strips/rejects; hidden in editor; live row unchanged) | Y |
| `articles` set `relatedArticles` | N | N (field is hidden and not writable; automatic related list) | N (legacy field is not writable; automatic related list) |
| `articles` set `articleType`, `videoFile`, `videoUrl`, `videoTitle`, assign `tags`, and edit SEO `meta` fields | N | Own (draft-only write guard; uploaded videos must pass the signature/size hook; video URLs must use supported HTTPS YouTube/Vimeo/direct sources; max 10 tags; authors may edit auto-filled SEO title/description/keywords/image and body image/video blocks) | Y |
| `videos` read | Pub | Y | Y |
| `videos` upload/create | N | Y | Y |
| `videos` update/delete/replace | N | N | Y (delete blocked while attached to an article hero `videoFile`) |
| `POST /api/hashtags`, `GET /api/hashtags?ids=...` | N | Y (resolve/create tags with normal tag validation; no metadata update/delete) | Y |
| `tags` read | Pub | Y | Y |
| `tags` create (valid title; server sets `key`/`slug`; no drafts) | N | Y | Y |
| `tags` update (title, slug, description, aliases, key) | N | N | Y |
| `tags` delete | N | N | Y (blocked while referenced by any article/version) |
| `media` read | Pub | Y | Y |
| `media` upload/create | N | Y | Y |
| `media` update/delete/replace | N | N | Y |
| `categories` read | Pub | Y | Y |
| `categories` create/update/delete | N | N | Y |
| `pages` read | Pub | Pub | All |
| `pages` create/update/delete/preview | N | N | Y |
| `homepage` read | Pub | Pub via site | Y |
| `homepage` update (including `showTrending`, `trendingStories`) | N | N | Y |
| `breaking-news` read | Pub | Pub via site | Y |
| `breaking-news` update | N | Y (add/edit/delete via the manager endpoints or the staff-only global) | Y |
| `header`, `footer`, `site-settings` read | Pub | Pub via site | Y |
| `header`, `footer`, `site-settings` update | N | N | Y |
| `design-settings` read | Pub (applied site-wide; not sensitive) | Y | Y |
| `design-settings` update (preset/font pairing/density/header/card style) | N | N | Y |
| `feature-flags` read | Pub via helper (flags are not secrets) | Y | Y |
| `feature-flags` update (toggle optional modules) | N | N | Y |
| `redirects` read/manage | N (except server-only one-hop resolver helper) | N | Y |
| `forms` read | Pub (contact form render) | Y (API-level; hidden in admin) | Y |
| `forms` create/update/delete | N | N | Y |
| `form-submissions` create | Y (validated, rate-limited) | Y (same public endpoint) | Y |
| `form-submissions` read/update/delete | N | N | Y |
| `search` read | Pub (published index only) | Pub | Y |
| `search` manage/reindex | N | N | Y |
| `webhooks` read/create/update/delete, reveal/replace key, test | N | N | Y (the key is returned only by the reveal and replace actions) |
| `webhook-deliveries` read, resend | N | N | Y |
| `webhook-deliveries` create/update/delete | N | N | N (server only) |
| `news-brief` settings read | Pub | Pub | Y |
| `news-brief` settings update, status, refresh now, remove a headline | N | N | Y |
| `news-briefs` read | Briefs with headlines only, without `sourceIds` | Same as guests | Y |
| `news-briefs` create/update/delete | N | N | N (server only) |
| `stories` read | Shown stories only | Own only | Y |
| `stories` create | N | Y (published directly, author set by the server) | Y |
| `stories` update/delete | N | Own only | Y |
| `campaigns` read | Running or starting within 20 minutes | Same as guests | Y |
| `campaigns` create/update/delete | N | N | Y |
| `campaign-images` read | Pub | Pub | Y |
| `campaign-images` create/update/delete | N | N | Y (delete refused while an ad uses the picture) |
| `monetization` read | Pub (its values are in the page and ads.txt anyway) | Pub | Y |
| `monetization` update (network codes) | N | N | Y |
| `payload-jobs` / jobs run | N | N | Y/system only |
| Cloudflare purge utility | N | N | system (hook only) |
| Payload jobs HTTP runner (`GET /api/payload-jobs/run`) | N | N (401) | Y |

### Important nuance: authors and published articles

The original brief says an author "can edit their own articles" but "cannot publish". This pack chooses the useful interpretation:

- Authors can open and edit **their own published articles**.
- Every author save is stored as a **pending draft version**.
- The live published article does not change.
- An admin reviews the pending draft and publishes it.
- Authors cannot unpublish, schedule, restore, or delete.

If the installed Payload version cannot enforce draft-only writes safely for updates (see section 4), the fallback is stricter: authors may edit only documents whose `_status` is `draft`. That fallback must be recorded in an ADR update and told to the owner. Never ship a version where an author update without `draft=true` can change a live published row.

### Version history detail

Authors need to edit their own drafts and (if allowed) their own pending draft of a published article. The admin UI may fetch the version list to show pending changes. In v1, `readVersions` is admin-only. During implementation, test whether an author can still load and save a pending draft with `readVersions` denied.

- If yes: keep admin-only.
- If no: allow version reads only for versions whose parent article belongs to the author, using a verified query constraint, and add tests that an author cannot read another author's versions.

Do not grant blanket staff `readVersions` without ownership tests.

## 3. Server-side enforcement rules

1. Access functions run on every Local API call where `overrideAccess` is false and on REST/GraphQL. Public pages must use `overrideAccess: false`. Never use `overrideAccess: true` for public reads.
2. Check `req.user?.role`; never trust role/author values from request bodies.
3. For author ownership, return **query constraints** (not `id === user.id` checks), because update/delete access functions may be called without an `id` for bulk operations:
   - read/update author: `{ author: { equals: user.id } }`
   - delete: admin only, so no author constraint needed
4. Field access:
   - `users.role.update`: admin only.
   - `users.jobTitle`, `users.bio`, `users.avatar`: create admin only; update admin or the document owner (`selfOrAdminField`); these are the public author-profile fields.
   - `articles.author.update`: admin only; `articles.authorName` read-only/admin sync.
   - `articles.featured`, `articles.breaking`, `articles.trending`, `articles.trendingUntil`: create/update admin only; hidden from authors with an admin-only field condition. Never trust a client-sent value from an author (Payload field access strips it; add hook defense in depth if needed and test).
   - `articles.relatedArticles`: legacy manual field; hidden and create/update denied for everyone. Automatic related articles do not read it.
   - `articles.publishedAt`: admin editable; auto-set on publish.
   - `articles.author.read`: public as a user id for byline links; the related user record is not populated for guests. `users` REST stays private.
   - `articles.articleType`, `articles.videoFile`, `articles.videoUrl`, `articles.videoTitle`, `articles.tags`, and the SEO `meta` fields: staff editable on own documents (subject to the draft-only guard); `tags` max 10, IDs validated/deduplicated server-side; uploaded videos must pass the signature/size hook; video URLs must pass the server allowlist; body rich text may include validated image and video blocks.
   - `videos`: public read; staff create; admin update/delete; the delete hook blocks removing a video referenced by an article hero `videoFile` (inline block references are not scanned).
   - `/api/hashtags`: authenticated staff only. It creates missing tags through the normal tag create hooks (document access rules still apply); no tag updates/deletes.
   - `tags.key`: server only; `tags.slug`: update admin only; `tags.create` staff; `tags.update`/`tags.delete` admin only (authors can create tags only through validated create; they cannot rename/retag/delete existing tags).
   - `feature-flags` and `design-settings`: update admin only. Flags are product switches, **not** authorization; access rules and tests still apply with every flag off.
5. Host hooks enforce business rules that access functions cannot express (author draft-only writes, author assignment, last-admin protection, tag delete reference guard, flag dependency validation). Hooks run for both REST and Local API; guard against system operations with no user.
6. **Server-only exceptions must be narrow and tested:** the redirect resolver may read a single redirect through Local API with `overrideAccess: false` and a server-only context flag allowed by the redirects read access function (see [`04-data-model.md`](04-data-model.md) section 10.1). Public author pages use a similar server-only `publicAuthorLookup` context allowed by `usersRead`, limited to staff ids and projecting only `id`, `name`, `jobTitle`, `bio`, and `avatar` in `lib/authors.ts`; `/api/users` remains denied to guests. Never use `overrideAccess: true` for public content/redirect/author reads, and never accept a client-supplied context/flag.
7. **Preview is an authorization boundary:** `/next/preview` requires `PREVIEW_SECRET` plus an authenticated staff session. It authorizes the target with `overrideAccess: false`, redirects only to a canonical path built from the stored document, and pages render drafts only when draft mode is on and the same staff user can read them. `/next/preview/exit` validates the return path. Never reuse `overrideAccess: true` in preview data reads.
7. Admin UI hiding is a UX layer only:
   - Hide `pages`, `redirects`, `forms`, `form-submissions`, homepage, header, footer, site-settings, design-settings, feature-flags from author navigation (`admin.hidden` or equivalent). Also hide `media`, `videos`, `categories`, and `tags` admin tabs from authors; their necessary read/create operations remain available through the article and profile APIs.
   - Authors get **المقالات**, **القصص**, **الأخبار العاجلة**, and **ملفي الشخصي** links. A verified-token route guard in `proxy.ts` lets authors reach only Articles, stories, breaking-news, their own `/admin/collections/users/{ownId}` profile record, and login/logout/account routes; all other admin content routes redirect to `/admin/collections/articles`. The Users collection no longer hides itself from authors because the profile editor is the default self-edit view; ownership is enforced by `usersRead`/`usersUpdate` plus `selfOrAdminField`.
   - On the article form, hashtags are entered with the chip/text field, which resolves or creates tags through `/api/hashtags`; cover images and article videos use the existing inline upload APIs. Hide admin-only article fields (`featured`, `breaking`, `trending`, `trendingUntil`) from authors with field visibility conditions; `author`, `authorName`, and the legacy `relatedArticles` field are hidden from the form.
   - Hide publish/unpublish/schedule controls for authors.
- Hidden navigation and route redirects do not replace access rules. Every hidden API route must still return 403/404 to an author; the collection/global access rules remain the enforcement layer.

## 4. Author draft-only write implementation

This section describes `site-settings.authorsCanPublish` **off**, which is the default. When it is on, `authorPublishGuard` and `articlesUpdate` let an author publish, schedule and unpublish their own articles; everything else stays the same ([ADR-0037](adr/0037-optional-author-publishing.md)).

### Target behavior

| Action | Result |
| --- | --- |
| Author creates article via admin or REST | Saved as draft; `author` = author; `_status` forced to `draft`; 403 if client insists on `_status: 'published'` |
| Author updates own draft | Draft version updated; still draft |
| Author updates own published article (no `_status` in body) | Draft version created; live row unchanged; published article remains visible unchanged |
| Author updates own published article with `draft=true` | Same as above |
| Author sends `_status: 'published'` on update | 403; no live change |
| Author sends unpublish (`_status: 'draft'` without draft mode) | Must not unpublish. Guard forces draft mode or rejects. Test exact request shape from Payload admin and REST. |
| Author schedules publish/unpublish | 403; no job created |
| Author restores a version | 403 (admin-only) |
| Author bulk-updates own articles | Same guard applies to each; publishing payload rejected |
| Author updates another author's article | 404/403 from access constraint |
| Author deletes any article | 403/404 |
| System job publishes scheduled article | Allowed when no user (or admin) is attached; lifecycle hooks run |

### Recommended approach

1. **Access update** for authors: allow own docs, but return `false` when `data?._status === 'published'` (this blocks direct publish intent, and helps block scheduling if Payload checks publish permission through access with publish data). Verify with tests how schedule creation checks permissions.
2. **`beforeOperation` hook** on create/update for non-admin staff:
   - Derive the role from `req.user`; only act when access is not overridden and the user is an author.
   - For update: reject with a 403 `APIError` if the request asks to publish/unpublish in a way that changes live state (`data._status === 'published'`, or the equivalent publish flag). Otherwise force `args.draft = true` (or the installed version's equivalent draft-write flag) so an update without an explicit draft flag still writes a version, not the live row.
   - For create: force draft status. Reject `_status: 'published'`.
   - Exact property names and mutation semantics must be verified in the installed Payload version's operation source/docs before coding. Write this test first.
3. **`beforeChange`** as defense in depth: strip or reject author changes to `author`/`authorName`; ensure no author-originated publish can slip through.
4. **Fallback** if step 2 cannot force draft mode reliably without patching Payload internals: change author update access to the official query constraint `{ _status: { equals: 'draft' } }` and tell the owner that authors can no longer edit published articles; admin must unpublish or duplicate to let them revise. Record an ADR update.

### Required tests (must fail closed)

Run against the real app + PostgreSQL, using HTTP requests and session cookies (not only unit mocks):

| Test ID | Actor | Request | Expected |
| --- | --- | --- | --- |
| PERM-01 | anonymous | `GET /api/articles?where[_status][equals]=draft` | only published docs or none; no drafts |
| PERM-02 | anonymous | `GET /api/articles/{draftId}` | 404/403 |
| PERM-03 | anonymous | `POST/PATCH/DELETE /api/articles` | 401/403 |
| PERM-04 | author A | create article with `_status: 'published'` | 403 or forced draft; nothing public |
| PERM-05 | author A | create article normally | doc created as draft, `author = A`, `authorName = A.name` even if body sends another author |
| PERM-06 | author A | read article list | only own drafts + own published; never author B's drafts |
| PERM-07 | author A | read author B draft by ID | 403/404 |
| PERM-08 | author A | PATCH own published article title (no draft flag) | 200/201 draft version; public row/API anonymous still old title; no public cache purge |
| PERM-09 | author A | PATCH own published article with `_status: 'published'` | 403; live row unchanged |
| PERM-10 | author A | PATCH own draft with `_status: 'published'` | 403; remains draft |
| PERM-11 | author A | schedule publish request | 403; no job queued |
| PERM-12 | author A | DELETE own article | 403 |
| PERM-13 | author A | PATCH own article `author` to B | 200 draft maybe, but `author`/`authorName` unchanged; or 403 |
| PERM-14 | author A | create/update/delete users, categories, pages, globals (homepage/breaking-news/header/footer/site-settings/design-settings/feature-flags), redirects, forms | 403/404 |
| PERM-15 | author A | read form submissions | 403/404 |
| PERM-16 | author A | update/delete media | 403/404 (create allowed) |
| PERM-17 | author A | change own `role` to admin | 403/field stripped; role remains author |
| PERM-18 | admin | create author account; author logs in | success |
| PERM-19 | anonymous | create user via REST after first admin exists | 403 |
| PERM-20 | admin | delete last admin | 422/400 (rejected) |
| PERM-21 | admin | publish article, preview pending author draft, publish it | success; live updates |
| PERM-22 | admin | schedule publish/unpublish; job runs | status changes at scheduled time; purge sent |
| PERM-23 | system/job | scheduled publish with no user | succeeds; `publishedAt` and purge correct |
| PERM-24 | author A | list versions of another article via any version endpoint | 403/404 |
| PERM-25 | author A | PATCH own published article with `featured`, `breaking`, `trending`, `trendingUntil`, or `relatedArticles` | 403 or fields stripped in draft; live row values unchanged |
| PERM-26 | author A | POST `/api/tags` valid title; then PATCH/DELETE that tag | create 201 with server-set `key`/`slug`, or 403 if inline-create disabled and documented; update/delete 403/404 |
| PERM-27 | author A / anonymous | PATCH `/api/feature-flags` or `/api/design-settings`; POST `/api/design-settings` | 403/404; settings unchanged; no purge |
| PERM-28 | author A | PATCH `/api/feature-flags` attempting to disable a flag that removes a route | 403/404; public behavior unchanged |
| PERM-29 | author A | PATCH own draft with `tags` IDs + `articleType`; then with 11 tags / duplicate IDs / nonexistent ID | valid saved; over-limit/nonexistent rejected by validation; duplicates deduped/rejected |
| PERM-30 | author A | duplicate-as-draft own article (if built); duplicate author B's article; admin duplicates any | own allowed (draft only, admin-only fields reset, no purge); other's 403/404; admin any |
| PERM-31 | author A | PATCH tag `title`, `slug`, `description`, `aliases`, or hidden `key` directly | 403/404; tag unchanged |
| PERM-32 | admin | PATCH design-settings valid values; PATCH feature-flags invalid dependency (`tagPages` on while `tags` off); PATCH valid flags | 200 + `purgeEverything` spy; invalid 400/422 with Arabic message; valid 200 + `purgeEverything` spy |
| PERM-33 | author A / anonymous | GET `/api/feature-flags` or `/api/design-settings` | 200 public read (not sensitive) or server-only helper; no admin secrets exposed |
| PERM-34 | anonymous | GET `/next/preview?secret=...&path=/article/{draftId}` (also with a valid secret but no session) | 401; no draft mode cookie |
| PERM-35 | author A | Preview own draft; preview author B's draft | Own: 307 to canonical + draft visible; other: 403 |
| PERM-36 | admin | Preview any author's draft and a page | 307; draft content visible; preview pages have no JSON-LD and are `noindex, no-store` |
| PERM-37 | author A | GET `/api/payload-jobs/run`; anonymous GET | 401; no job data exposed |
| PERM-38 | author A / admin | POST `/api/articles/{id}/duplicate` for own/other published article; admin duplicate | Own draft only; other 403; admin draft with `publishedAt`, `featured`, `breaking`, `trending`, `trendingUntil`, `relatedArticles` reset; no purge |
| PERM-39 | author A / admin / anonymous | POST `/api/videos`; PATCH/DELETE video | staff upload 201; author update/delete 403; admin update/delete allowed; delete blocked while an article hero uses it |
| PERM-40 | author A / anonymous | POST `/api/hashtags` resolve/create; GET `/api/hashtags?ids=...` | staff 200 with existing/new tags; admin allowed; anonymous 403 |
| PERM-41 | anonymous / author A / admin | `/api/webhooks`, `/api/webhook-deliveries`, and the reveal, replace, test and resend actions | anonymous and author 403; admin allowed, and no list or record contains `secret` |
| PERM-42 | anonymous / author A / admin | Create, update and delete `/api/campaigns` and `/api/campaign-images`; update `/api/globals/monetization`; read scheduled and ended ads | anonymous and author 403, and they see only running ads; admin allowed |
| PERM-43 | anonymous / author A / admin | Update `/api/globals/news-brief`; its `status`, `refresh` and `remove-item` actions; write to `/api/news-briefs` | anonymous and author 403; admin allowed, except direct writes to `/api/news-briefs`, which are 403 for everyone |
| PERM-44 | anonymous / author A / author B / admin | Create, read, update and delete `/api/stories`; send `author`, `publishedAt` or `homeUntil` | anonymous reads shown stories only and cannot write; authors manage only their own, and the sent fields are ignored; admin manages all and can change `author` |

Add tests for GraphQL returning disabled/not found, and for `/api/users/first-register` only working on an empty DB. Test raw REST with `credentials` cookies; UI-only checks are insufficient. API paths like `/api/articles/{draftId}` in tests are REST endpoints, not public routes.

**Implementation evidence (19 Dec 2026):** `npm run test:int` covers the guest/author/admin boundaries, encoded Arabic article/category/tag routes, draft preview (own/other/admin), jobs runner authorization, search REST routing, duplicate resets, upload/hashtag endpoints, and video permissions/delete guards. The full PERM-01..40/REST scheduling and bulk-operation matrix is still partly manual; see [`23-implementation-review.md`](23-implementation-review.md).

## 5. Admin UI visibility

The admin is Arabic RTL. For authors:

- Navigation shows **المقالات**, then under **مساحة الكاتب**: **القصص**, **الأخبار العاجلة** and **ملفي الشخصي**, with the **مقال جديد** action; `/admin` redirects authors to `/admin/collections/articles`. Media/video upload and tag/category access for writing continue inside the article form via their APIs; the avatar relationship picker can also open a new-media drawer directly from the profile.
- Hide **المستخدمون** (list/create), **الصفحات**, **التصنيفات**, **الوسوم**, **الوسائط**, **الفيديوهات**, **التحويلات**, **النماذج**, **إرسالات النماذج**, **الصفحة الرئيسية**, **الترويسة**, **التذييل**, **إعدادات الموقع**, **إعدادات التصميم**, **مزايا الموقع** from the author admin workspace. The profile link opens only the author's own user edit record.
- Hide `featured`, `breaking`, `trending`, `trendingUntil`, and admin/settings controls not intended for authors from the article editor; `author`, `authorName`, and `relatedArticles` are hidden. Keep `articleType`, tags, slug, cover, body, category, excerpt, video fields, and the auto-filled editable SEO `meta` fields. The article editor is tabbed (content / advanced / SEO) to keep the default view short.
- Hide the version history view (v1).
- Hide publish/unpublish/schedule/delete controls. The save action should communicate "حفظ كمسودة" (save draft).
- Admin sees all navigation and controls.
- Hiding collections must not break the article category selector. If hiding `categories` removes it from relationship options, keep it visible read-only for authors or customize the selector. Test.

Verified in Payload 3.97: `admin.hidden` removes the entity from the admin `visibleEntities`/navigation but does not remove its relationship API reads; author category/tag/media/video API reads returned 200 after hiding those admin tabs, so the article form still has its selectors and uploads. Access rules remain the enforcement layer; hidden navigation is clarity only.

## 6. First admin and account lifecycle

1. Fresh database with zero users. Anyone who reaches the first-user screen can create the first account, so do this immediately after deployment before exposing the site broadly.
2. The first user is forced to `role: 'admin'`.
3. Owner creates author accounts in admin with strong generated passwords and shares them through a secure channel. There is no email invite flow in v1.
4. Staff can change their own password in admin. Admin can change roles (except removing the last admin) and delete accounts. Deleting an author does not delete their articles; their `author` relationship may become empty. Do not allow deleting a user who still owns articles; block with a validation message asking admin to reassign articles first. Add this to user `beforeDelete`.
5. Lost password for staff: admin sets a new password in admin. No public password reset email flow is required in v1; if SMTP is added, verify Payload's forgot-password feature and access.

## 7. Security test cadence

- Run the permission suite on every change to access rules, hooks, Payload version, or auth config.
- Never mark a phase complete if a permission test is skipped or expected to fail.
- Record evidence (status codes + relevant response fields, never passwords/cookies/tokens) in the phase handoff.
