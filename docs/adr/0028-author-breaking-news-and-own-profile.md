# ADR-0028: Authors manage breaking news and their own public profile

- **Status:** Accepted
- **Date:** 2026-12-23
- **Decision owners:** Owner / builder
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`05-permissions.md`](../05-permissions.md), [`11-security.md`](../11-security.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md)
- **Supersedes parts of:** ADR-0009 (admin-managed profile writes), ADR-0020 (Articles-only author workspace)

## Context

The owner asked that every author account be able to add, edit, and delete breaking headlines, and that every user be able to update their own public profile with a profile image, bio, job title, and display name. The earlier policy restricted both to admins and showed authors only the Articles workspace.

## Decision

### Breaking news

- `breaking-news` update access is `staffOnly` (admin or author); public read stays `anyone`.
- The admin-only gate on the three breaking-news manager endpoints (`quick-add`, `quick-update`, `quick-delete`) becomes a staff gate (guests 403, admins/authors allowed).
- The **الأخبار العاجلة** admin page and nav link are visible to authors. The same single manager block, newest-first ordering, validation, 24-hour expiry, scheduled physical cleanup, and Cloudflare purge still apply.
- Authors can manage all breaking rows; no per-item ownership model is needed for this shared editorial ticker.

### Own profile

- Users continue to have `read` = admin all / author own and `update` = admin all / author own.
- `jobTitle`, `bio`, and `avatar` are writable by an admin or by the owner of that user record (`selfOrAdminField`). Creation remains admin-only. Authors can upload a new image through the avatar relationship picker because Media create access is already `staffOnly`.
- `name`, email, and password remain self-editable through the existing Users auth form. `role` remains admin-only and is protected by both field access and the `enforceUserRoleRules` hook.
- The default Payload user edit view is the profile editor; the profile collapsible opens by default. The author nav links **ملفي الشخصي** directly to `/admin/collections/users/{ownId}`.
- `UserGallery`/Users list remains admin navigation only; authors do not get the list or create route.

### Admin routing and navigation

- Author nav: **المقالات**, then **مساحة الكاتب** → **الأخبار العاجلة**, **ملفي الشخصي**.
- `proxy.ts` still redirects authors away from all other admin routes, but now allows `/admin/globals/breaking-news` and only their own `/admin/collections/users/{ownId}` (plus the existing auth routes and Articles). The proxy is UX-only; API access rules enforce ownership.
- `/admin` still redirects authors to `/admin/collections/articles`.

## Consequences

- Authors gain two editorial self-service flows without gaining access to other users, roles, other globals, taxonomy metadata, publishing, or deletion of articles.
- `Users.admin.hidden` is removed so the self-edit view is reachable; listing and ownership limits are enforced by access rules and the author route guard.
- Tests must cover author success for breaking add/edit/delete, guest rejection, own-profile field/avatar updates, other-user rejection, role non-escalation, and the author-only nav/route boundary.
