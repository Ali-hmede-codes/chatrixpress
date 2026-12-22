# Admin UI components

These components provide the custom Payload admin shell while keeping Payload's document forms, auth, and access rules.

- `brand.ts` — fallback brand copy (`ChatrixPress`, panel label, site link).
- `site-brand.server.ts` — server-only helper that reads the current `site-settings.siteName` for admin branding; falls back to `brand.ts` when the database is unavailable.
- `AdminBranding.tsx` — `AdminLogo` (simple login wordmark showing the current site name) and `AdminIcon` (admin header mark).
- `AdminNav.tsx` — server wrapper registered as `admin.components.Nav`; builds role-aware navigation groups from `site-settings` and the signed-in user.
- `AdminNavClient.tsx` — responsive custom sidebar: grouped tabs, active states, new-article button, site link, user/logout block, and a mobile full-screen drawer with its own close button. Authors get only the Articles tab; admins keep all tabs grouped as content / site / settings / administration.
- `AdminHome.tsx` — custom dashboard view registered at `admin.components.views.dashboard`. Admins see live article/media counts, the five latest articles, and four common shortcuts. Author sessions are redirected to `/admin/collections/articles`.
- `MediaGallery.tsx` — client gallery registered in Media's `beforeListTable` slot. It reads the current page through `useListQuery`, renders responsive image cards, and offers a **عرض الجدول / عرض الصور** toggle. The default table stays in the DOM and is restored for table mode and for relation-picker drawers, preserving columns, selection, bulk actions, and the article editor's existing-media picker.
- `TaxonomyGallery.tsx` — shared client card view registered in Categories' and Tags' `beforeListTable` slots, with a `kind` client prop. Categories show hierarchy/parent labels (using stored breadcrumbs when needed); tags show alias chips and a no-description fallback. It uses the same table/drawer fallback as the Media gallery.
- `VideoGallery.tsx` — client card view registered in Videos' `beforeListTable` slot: play tile, format badge, title, filename, and formatted size. Filename and size are LTR-isolated inside RTL; table mode and the article video picker drawer keep Payload's selectable table.
- `AdminRowLabels.tsx` — shared client `RowLabel` components for Header nav items, Footer column/link/social rows, Breaking News headlines, and Homepage sections. Homepage section labels resolve the category title through the inline relationship or a cached public categories request, then show a short design name. Paired with Arabic array labels and collapsed row defaults.
- `UserGallery.tsx` — card view for Users with initials, role badges (مسؤول/كاتب), email, and editorial title; the table fallback keeps search, columns, selection, and bulk actions.
- `PageGallery.tsx` — card view for Pages with title, published/draft badge, path, and last-update date; the table fallback keeps the same Payload controls.
- `RecordGallery.tsx` — shared `kind`-based card view for Forms (field count/submit label), Form Submissions (form title + first-values preview), Redirects (from → to + 301/302 badge), and Search Index (title/category/excerpt/date). The table remains available through the toggle; the search plugin's reindex action is preserved in the search overrides.
- `ArticleEditorStats.tsx` — live article-editor UI field showing word count, character count, and estimated reading time from the current Lexical content; it stores no database field.

The custom navigation and dashboard were introduced on 22 Dec 2026 as the first
phase of the owner's admin redesign. Payload's list/edit/global views remain in
use for now, restyled through `admin-theme.css`; per-tab custom views can replace
them incrementally without changing the data model. The proxy also redirects
valid author sessions away from other admin content routes (for example media
or category lists) while keeping `/admin/account` and Articles available; this
is a navigation guard, not a replacement for collection/global access control.

The login page intentionally uses Payload's plain default form: no intro card,
field icons, or footer block. Do not add decorative login components without an
owner request. `admin-metadata.ts` replaces the fallback brand in the admin
browser titles with the current site name, read from `site-settings`.

Registration lives in `backend/src/payload.config.ts` under `admin.components`; the generated
`backend/src/app/(payload)/admin/importMap.js` is rebuilt with `npm run generate:importmap`.

Theme tokens (brand colours, paper/surface/ink scale, radii, font) live at the top of
`backend/src/app/(payload)/admin-theme.css`. Change those tokens first; the rest of that file contains
scoped Payload overrides. The admin is intentionally light-only via `admin.theme: 'light'`.
Field checkboxes are rendered as iOS-style switches; setting rows are full-width
cards on every screen. The article type tabs use a compact segmented control.
Less-used settings groups in the feature-flags, design-settings, site-settings,
and homepage globals use Payload `collapsible` fields with `initCollapsed` so
primary controls are seen first; child field names and data paths do not change.

Hover, focus, disabled and file-upload states are styled centrally in the same CSS file. Icons are
self-hosted SVGs in `backend/public/admin-icons/`, mapped to nav/card IDs and quick-link data attributes in
the icon section of `admin-theme.css`. Add a new SVG and one selector group there when adding an admin
destination; the icon set has no external requests.

The fallback brand copy belongs in `brand.ts` or the small components above;
the live site name is edited in **إعدادات الموقع** (`site-settings.siteName`).
Admin-theme tokens belong in the CSS file; access rules remain in the
collections/globals and are never replaced by `admin.hidden`. Every collection
and global sets `admin.hideAPIURL: true` so the Payload API tab is not exposed
in the admin UI.
