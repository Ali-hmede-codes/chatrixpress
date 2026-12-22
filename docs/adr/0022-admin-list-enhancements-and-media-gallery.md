# ADR-0022: Per-tab admin list enhancements with Payload table fallback

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decision owners:** Owner / builder
- **Related docs:** [`17-checklists.md`](../17-checklists.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0020`](0020-custom-admin-shell-and-author-article-workspace.md), [`ADR-0021`](0021-admin-settings-simplification.md)

## Context

The owner wants the admin redesigned tab by tab. Replacing Payload list views wholesale would risk losing working features: search, filtering, pagination, bulk actions, column choice, bulk upload, and the selectable media table used inside relationship pickers.

The first custom list enhancement is the Media tab. It should be visual and simple for day-to-day image management, while still allowing bulk operations and keeping the article editor's **اختر من القائمة** picker functional. Categories and Tags are the next tabs using the same approach.

## Decision

1. Enhance existing Payload list views through supported `admin.components.beforeListTable` (and related slots), client components, and scoped CSS instead of replacing the whole list view.
2. The Media tab renders a responsive card gallery using `useListQuery` for the current page of documents and the admin config for edit URLs. Cards show the thumbnail, alt text, filename, and dimensions.
3. Keep Payload's default table in the DOM:
   - in the normal Media list, CSS hides the table and gallery mode is the default;
   - a **عرض الجدول / عرض الصور** toggle switches between the gallery and Payload's table, preserving column choice, row selection, and bulk edit/delete;
   - search, filtering, pagination, create, and bulk-upload controls stay as Payload provides them.
4. Never hide tables inside a list drawer. Media relationship pickers (article cover selection, etc.) use Payload's list drawer; CSS explicitly restores the table inside `.list-drawer` and hides the gallery there. This keeps **اختر من القائمة** selectable and unchanged.
5. Use the shared admin theme tokens for the gallery cards, header, toggle, and empty/fallback states. No media fields, stored data, URLs, access rules, or schema are changed.
6. Future per-tab list redesigns follow the same low-risk pattern: enhance via components/slots and retain a table or equivalent path for bulk operations and pickers. If a tab cannot keep the default table underneath, it needs an explicit replacement plan for selection, bulk actions, and drawer behavior.
7. Categories and Tags use a shared `TaxonomyGallery` client component in `beforeListTable`. Category cards show the title, description, and parent category (derived from the stored breadcrumbs when the list response only carries a parent ID); tag cards show the title, description, and alias chips. Both use the same **عرض الجدول / عرض البطاقات** fallback, hide the gallery inside relation drawers, and preserve Payload's search, filters, pagination, create, selection, and bulk actions.
8. Videos use `VideoGallery.tsx`: cards show a deterministic video tile with a play icon and format badge, the video title, filename (LTR-isolated, with readable metadata direction), and formatted file size. The table toggle restores columns, selection, and bulk actions; the article editor's video relation drawer keeps Payload's selectable table.
9. Users and Pages use card views through `UserGallery.tsx` and `PageGallery.tsx`: user cards show an initial avatar, name, role badge (مسؤول/كاتب), LTR email, and editorial title; page cards show title, published/draft status, path, and LTR date. Both use the same table fallback. The user edit form groups optional public-profile fields in an initially collapsed **الملف العام** group.
10. Forms, Form Submissions, and Redirects use a shared `RecordGallery.tsx` with a `kind` client prop: forms show title, field count, submit label, and date; submissions show the form title (with a cached forms lookup when the list only carries an ID), a short first-values preview, and date; redirects show the old path, type badge, destination path, and date. The same table toggle and drawer fallback apply; the search plugin's own reindex list action is intentionally not replaced.
11. Search Index uses the same `RecordGallery` with `kind: 'search'`: cards show the title, category badge, excerpt preview, and date, with the table fallback and pagination. The search plugin's **إعادة الفهرسة** list action is preserved; its `collectionLabels` server prop receives the Articles labels object so the reindex menu shows **المقالات** instead of the raw collection slug.

## Consequences

### Positive

- The Media tab becomes a visual, two-column mobile-friendly gallery while retaining every Payload list feature.
- The article editor keeps its working existing-media picker and upload flow.
- The implementation avoids custom list-query/selection plumbing and does not change the data model.
- The pattern is reusable for Categories, Tags, Pages, Users, Forms, and other tabs.

### Negative / risks

- The gallery relies on Payload's admin CSS class names and `useListQuery` shape; upgrades must re-run the Chrome checks.
- The gallery/table choice is currently per render (not stored as a user preference); future work may persist it.
- Hiding the table in gallery mode removes direct bulk selection until the table toggle is used; the toggle remains visible and explicit.

## Verification

- Chrome/CDP at 1600px: 10 media cards render in the default gallery, with images and labels; toggle shows Payload's table and the columns control.
- Chrome/CDP at 390px: two-column gallery with no horizontal overflow.
- Search for `logo` reduces the gallery to the one matching card; page 2 shows the remaining card; pagination stays functional.
- Article create → **اختر من القائمة**: the drawer keeps Payload's selectable table (`display: block`) and hides the gallery; existing image selection remains available.
- Categories: 6 category cards at 1600px (including سياسة with **داخل: أخبار**) and at 390px; 8 tag cards with alias chips and **لا يوجد وصف بعد** fallback for tags without descriptions; grid/table toggle restores the table and columns control.
- Videos: one video card with MP4 badge, title, filename and `3.5 MB` metadata at 1600px, and a 390px card view with no horizontal overflow; the article video picker drawer shows the selectable table (`1` row) and hides the gallery.
- Users and Pages: 3 user cards (admin/author role badges) and 4 page cards (published/draft status) at 1600px; table toggles restore the table/columns control; 390px views have no horizontal overflow; user edit shows a closed **الملف العام** group.
- Forms/Submissions/Redirects: one form card (5 fields + submit label), one submission card (form title + name/email preview), and two redirect cards (301/302 with from→to paths); each table toggle restores the table/columns control; 390px redirect view has no horizontal overflow.
- Search Index: 10 result cards on page 1 (of 20), with category badge, excerpt, and date; table toggle restores the table and columns; the **إعادة الفهرسة** action remains in the list actions and its menu shows **المقالات** and **جميع المجموعات**; 390px card view has no horizontal overflow.
- 207 unit tests, 34 integration tests, production build and restart pass.

Screenshots: [`admin-2026-12-22-media/media-gallery.png`](../assets/admin-2026-12-22-media/media-gallery.png), [`media-gallery-mobile.png`](../assets/admin-2026-12-22-media/media-gallery-mobile.png), [`media-table.png`](../assets/admin-2026-12-22-media/media-table.png).
Screenshots for the taxonomy pass: [`admin-2026-12-22-taxonomy/categories.png`](../assets/admin-2026-12-22-taxonomy/categories.png), [`categories-mobile.png`](../assets/admin-2026-12-22-taxonomy/categories-mobile.png), [`tags.png`](../assets/admin-2026-12-22-taxonomy/tags.png), [`tags-mobile.png`](../assets/admin-2026-12-22-taxonomy/tags-mobile.png).
Screenshots for the Videos pass: [`admin-2026-12-22-videos/videos.png`](../assets/admin-2026-12-22-videos/videos.png), [`videos-mobile.png`](../assets/admin-2026-12-22-videos/videos-mobile.png), [`videos-table.png`](../assets/admin-2026-12-22-videos/videos-table.png).
Screenshots for the Users/Pages pass: [`admin-2026-12-22-users-pages/users.png`](../assets/admin-2026-12-22-users-pages/users.png), [`users-mobile.png`](../assets/admin-2026-12-22-users-pages/users-mobile.png), [`user-edit.png`](../assets/admin-2026-12-22-users-pages/user-edit.png), [`pages.png`](../assets/admin-2026-12-22-users-pages/pages.png), [`pages-mobile.png`](../assets/admin-2026-12-22-users-pages/pages-mobile.png).
Screenshots for the Forms/Redirects pass: [`admin-2026-12-22-forms-redirects/forms.png`](../assets/admin-2026-12-22-forms-redirects/forms.png), [`form-submissions.png`](../assets/admin-2026-12-22-forms-redirects/form-submissions.png), [`redirects.png`](../assets/admin-2026-12-22-forms-redirects/redirects.png), [`redirects-mobile.png`](../assets/admin-2026-12-22-forms-redirects/redirects-mobile.png).
Screenshots for the Search pass: [`admin-2026-12-22-search/search.png`](../assets/admin-2026-12-22-search/search.png), [`search-mobile.png`](../assets/admin-2026-12-22-search/search-mobile.png).
