# Admin UI components

These components provide the custom Payload admin shell while keeping Payload's document forms, auth, and access rules.

- `brand.ts` — fallback brand copy (`ChatrixPress`, panel label, site link).
- `site-brand.server.ts` — server-only helper that reads the current `site-settings.siteName` for admin branding; falls back to `brand.ts` when the database is unavailable.
- `AdminBranding.tsx` — `AdminLogo` (simple login wordmark showing the current site name) and `AdminIcon` (admin header mark).
- `AdminNav.tsx` — server wrapper registered as `admin.components.Nav`; builds the menu for the signed-in role. It lists daily work only (ADR-0041).
- `settings-links.ts` + `SettingsHome.tsx` + `SettingsSearch.tsx` — **كل الإعدادات** at `/admin/settings`: every settings screen as a card, with a search box. Add new settings screens to `settings-links.ts`.
- `AdminNavClient.tsx` — the menu: sidebar from 1024px (collapsible to icons, remembered per browser), drawer below that, and on phones a sheet of large buttons plus the bottom tab bar. Logout is a plain `<a>` on purpose, so the previous account's cached menu is dropped.
- `ListShell.tsx` — shared by every card list: `useAdminList`, the count line, the **بطاقات / جدول** toggle, and `RecordCard`. Payload's table stays in the DOM for table mode and for picker drawers.
- `ArticleStatusTabs.tsx` + `article-links.ts` — **الكل / منشورة / مسودات** tabs above the article list; they set the normal `_status` list filter.
- `AdminHome.tsx` — dashboard registered at `admin.components.views.dashboard`: buttons to add content, waiting drafts and messages, the six latest articles, and shortcuts. Author sessions are redirected to `/admin/collections/articles`.
- `MediaGallery.tsx` — client gallery registered in Media's `beforeListTable` slot. It reads the current page through `useListQuery`, renders responsive image cards, and offers a **عرض الجدول / عرض الصور** toggle. The default table stays in the DOM and is restored for table mode and for relation-picker drawers, preserving columns, selection, bulk actions, and the article editor's existing-media picker.
- `TaxonomyGallery.tsx` — shared client card view registered in Categories' and Tags' `beforeListTable` slots, with a `kind` client prop. Categories show hierarchy/parent labels (using stored breadcrumbs when needed); tags show alias chips and a no-description fallback. It uses the same table/drawer fallback as the Media gallery.
- `VideoGallery.tsx` — client card view registered in Videos' `beforeListTable` slot: play tile, format badge, title, filename, and formatted size. Filename and size are LTR-isolated inside RTL; table mode and the article video picker drawer keep Payload's selectable table.
- `AdminRowLabels.tsx` — shared client `RowLabel` components for Header nav items, Footer column/link/social rows, and Breaking News headlines. Paired with Arabic array labels and collapsed row defaults.
- `UserGallery.tsx` — card view for Users with initials, role badges (مسؤول/كاتب), email, and editorial title; the table fallback keeps search, columns, selection, and bulk actions.
- `PageGallery.tsx` — card view for Pages with title, published/draft badge, path, and last-update date; the table fallback keeps the same Payload controls.
- `RecordGallery.tsx` — shared `kind`-based card view for Forms (field count/submit label), Form Submissions (form title + first-values preview), Redirects (from → to + 301/302 badge), and Search Index (title/category/excerpt/date). The table remains available through the toggle; the search plugin's reindex action is preserved in the search overrides.
- `article-steps.ts` + `ArticleSteps.tsx` — the article form's four steps: the السابق / التالي bar and the checklist with the publish button. The checklist follows the server's publish rules.
- `ArticleGallery.tsx` — article rows with photo, status and date; the table view keeps selection and bulk actions.
- `CategoryPicker.tsx` + `useCategories.ts` — the article category as buttons, with a shared short-lived category list.
- `ChoiceField.tsx` + `LayoutSketch.tsx` — a select shown as drawings or buttons. Use `pictureChoices(kind)` or `choiceButtons` from `field-components.ts` in a field's config.
- `HomepageSections.tsx` — homepage sections: add with one tap, move, hide.
- `ArticleEditorStats.tsx` — live article-editor UI field showing word count, character count, and estimated reading time from the current Lexical content; it stores no database field.
- `CoverImageField.tsx` — the article's cover photo box: Payload's upload field plus a red message when the photo is missing on publish.
- `useImageOnly.ts` — refuses a dropped, pasted or picked file that is not a picture, with a message. Used by the cover box and by `ImageOnlyNotice.tsx` in the photo form.
- `NewsBriefPanel.tsx` — top of the **موجز الأخبار** settings: the current brief, the next time, **تحديث الموجز الآن**, and its headlines with a remove button.
- `StoryGallery.tsx` — card view for Stories with the picture, title and where the story shows now (homepage, stories page only, or hidden); the table fallback keeps the same Payload controls. `StorySlideRowLabel` in `AdminRowLabels.tsx` names each slide.

Payload's list, edit, and global views stay in use, restyled as one design
(ADR-0030). The proxy also redirects valid author sessions away from other admin
content routes while keeping their own pages available; this is a navigation
guard, not a replacement for collection/global access control.

The login page intentionally uses Payload's plain default form: no intro card,
field icons, or footer block. Do not add decorative login components without an
owner request. `admin-metadata.ts` replaces the fallback brand in the admin
browser titles with the current site name, read from `site-settings`.

Registration lives in `backend/src/payload.config.ts` under `admin.components`; the generated
`backend/src/app/(payload)/admin/importMap.js` is rebuilt with `npm run generate:importmap`.

Styles live in `backend/src/app/(payload)/`:

- `admin-theme.css` — tokens (colours, radii, control height, fonts), buttons, badges, fields, switches. Change tokens here first.
- `admin-shell.css` — sidebar, drawer, tab bar, top bar, login, and the icon for each menu item (`#nav-*`).
- `admin-lists.css` — dashboard, lists, cards, tables, and the row-to-card layout.
- `admin-editor.css` — document pages, save bar, tabs, uploads, and custom fields.

Payload's CSS is inside `@layer payload-default`, so these files win without
`!important`. Breakpoints: 768px (phone), 1024px (sidebar); tables become cards
from their own width with a container query. The admin is light-only via
`admin.theme: 'light'`.

Icons are self-hosted SVGs in `backend/public/admin-icons/`. A menu entry also
needs one `#nav-*` line in `admin-shell.css`; a settings card names its file in
`settings-links.ts`.

The fallback brand copy belongs in `brand.ts` or the small components above;
the live site name is edited in **معلومات الموقع** (`site-settings.siteName`).
Admin-theme tokens belong in the CSS file; access rules remain in the
collections/globals and are never replaced by `admin.hidden`. Every collection
and global sets `admin.hideAPIURL: true` so the Payload API tab is not exposed
in the admin UI.
