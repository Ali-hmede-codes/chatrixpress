# 24 - Editorial frontend redesign (19 Dec 2026)

**Scope:** press-style frontend and editorial work for the owner: the homepage news ticker/bar, public author writing/pages, article reading layout, article video support (hero and inline), editor toolbar and media insertion, automatic/editable SEO metadata including meta keywords, social icons, reusable components, shared footer/masthead, and the light branded admin/login shell.
**Status:** implemented locally and checked in Chrome at 1440px and true 390px mobile emulation. The dark breaking board was replaced with the light "على مدار الساعة" ticker after the owner supplied that reference. Author pages, article video links, and the reworked article layout followed the owner's request on the same date (ADR-0009). The latest owner revisions moved the ticker into a left rail, added an animated top news bar with reduced-motion support, removed the panel backgrounds/outer borders plus the label/button pill backgrounds after the owner said the boxed look felt too "AI", removed the visible pause button from the top bar by request (the bar is now server-rendered with no client state), reworked article cards into borderless smooth editorial cards (default `flat` card style) with larger media corners, a 3:2 image frame and airier grids, and made the admin light and easier to navigate while preserving Payload's built-in workflows. The admin pass includes icon-led navigation/cards/quick actions, clearer input focus/disabled states and a designed media-upload dropzone. A later owner cleanup made the login plain (site-name wordmark plus Payload's default form), removed the admin API tab, and made admin branding/titles follow the site name. The latest editorial pass added a fixed formatting/insert toolbar, image blocks, a validated inline video block, auto-filled editable SEO title/description/keywords/image fields, and meta-keyword output.

## 1. Direction

The brief was "modern UI/UX, newsroom feel, not AI-looking". The current design:

- uses strong Arabic editorial typography with a clear headline hierarchy;
- uses thin rules, a compact masthead, and controlled red urgent accents;
- keeps the "على مدار الساعة" ticker light: red title/rule, 24-hour times, quiet separators, an accent bar on the newest breaking row, now as a transparent left rail with the plain red "آخر الأخبار العاجلة" label on the left of the header (no container background/border, no label pills);
- adds a slim animated top news bar (latest/breaking headlines) with hover/focus pause, a hidden non-focusable duplicate track, and a static scrollable fallback under reduced motion; the owner requested no visible pause button;
- gives people (authors) a real presence: byline avatars, linked authors, a public directory, profile pages, and an article author rail;
- treats article video as a first-class hero: click-to-play facade, no third-party frame load before activation;
- keeps the admin panel and login in a consistent light newsroom theme (warm paper background, white surfaces, dark teal actions, red brand mark, self-hosted Arabic font) with one small token file and reusable admin components;
- uses restrained cards with fixed image aspect ratios and category kickers;
- uses inline SVG brand/platform icons (no third-party icon package or requests);
- uses existing design tokens (`--color-*`, `--radius`, `--section-gap`, etc.), so Classic/Modern/Bold and density/card/header settings still apply.

No public dark mode, dark breaking board, engagement counters, ads, newsletter, or third-party analytics were introduced.

## 2. What changed

### Flexible header logo (23 Dec 2026, ADR-0029)

- **الترويسة** now has an **إظهار اسم الموقع بجانب الشعار** switch (on by default). Turn it off to render only the uploaded logo; if no logo is set, the site name stays as the fallback so the header is never empty.
- **أبعاد الشعار** offers **أبعاد الشعار الأصلية (تلقائي)**, **مربع (1:1)**, **أفقي (4:3)**, and **عريض (16:9)**. The original option reads the media width/height and matches the logo exactly; preset options set the frame aspect ratio. The image uses `object-fit: contain`, never `cover`, so wide or tall logos are not cropped or stretched.
- Desktop logo height remains 2.75rem with a max width of 11rem (mobile 2.35rem / max 9rem); the width follows the chosen ratio. Verified at 1600px and 390px with the seeded 1200×630 logo: frame ratios measured 1.9045 (original), 1.0, 1.3331, and 1.7777, no page overflow, no console errors, admin labels and switch/select present, and the no-logo fallback still shows the site name.

### Masthead and footer

- `SiteHeader`: slim primary-color top bar with the Arabic date and site description; configured social links from the footer global render as icon links; cleaner brand/nav/search layout with icon search and icon mobile-menu trigger.
- `MobileMenu`: icon trigger/close, labelled actions, focus trap and body-scroll lock; full-screen editorial list layout.
- `SiteFooter`: brand panel with description and social icon links, auto-fit link columns, clear copyright, and 44px touch-friendly links.
- `SocialLinks` / `SocialIcon`: shared social rendering; platform labels and HTTPS-only URL checks; malformed links are ignored.
- `icons.tsx`: local SVG icons (search, menu, close, arrow, copy, check, play).

### Admin and login light theme

- `admin.theme: 'light'` and `admin.avatar: 'default'`: the admin no longer follows the OS dark preference and no longer requests Gravatars; header account UI uses the local default avatar styled with the brand palette.
- `src/app/(payload)/admin-theme.css` is imported by the Payload root layout. Its header comment and token block own the admin brand/paper/ink/border/radius values, Noto Sans Arabic font variable, and Payload elevation overrides; the rest of the file contains focused overrides for the shell, dashboard, list tables, form controls and login. Change these tokens first, not individual component colours.
- `src/components/admin/` contains the small server-rendered admin components:
  - `AdminBranding.tsx` provides the simple login wordmark (`AdminLogo`, site name only) and compact header mark (`AdminIcon`).
  - `site-brand.server.ts` reads the current `site-settings.siteName`; `brand.ts` holds fallback copy.
  - `AdminNav.tsx` + `AdminNavClient.tsx` provide the custom grouped sidebar (`admin.components.Nav`): active states, new-article action, site link, user/logout block, and a mobile drawer. Admins keep all tabs; authors see Articles plus **الأخبار العاجلة** and **ملفي الشخصي** (ADR-0028).
  - `AdminHome.tsx` is the custom dashboard (`admin.components.views.dashboard`): live article/media/draft counts, latest articles, and four shortcuts. Author sessions redirect to the Articles list.
  - Fallback brand strings live in `brand.ts`; component paths/exports are registered in `payload.config.ts` and compiled by `npm run generate:importmap`.
- The login screen is now Payload's plain default form with only the current site-name wordmark; the previous card, intro copy, field icons, and return-to-site footer were removed by owner request. `/admin/forgot` also uses the plain default form.
- Admin browser titles use the current site name (`lib/admin-metadata.ts` wraps Payload metadata and replaces the fallback brand); the login/nav wordmark uses the same value from `site-settings.siteName`.
- `backend/public/admin-icons/*.svg` is a small self-hosted icon set used through CSS masks in `admin-theme.css`: every nav link and dashboard card has an icon, quick actions have icons, and the media upload dropzone has a large upload icon. Navigation/card IDs map to icon files; an unmapped nav item falls back to the pages icon. Add a new SVG and one selector group when adding a new admin destination.
- Login and edit-form controls now share the light style: rounded text fields, readable labels, hover/focus borders, disabled states, and a larger clear file-upload dropzone with a primary “اختر ملف” action.
- The default collection-tile dashboard was replaced by the custom `AdminHome` view on 22 Dec 2026. Admin-only globals (homepage, header, footer, site settings, design settings, flags), plus media/videos/categories/tags admin tabs, use `hiddenFromAuthors`; authors only get the explicit Articles, breaking-news, and own-profile routes.
- Admin-only globals remain protected by their existing `access` rules; `admin.hidden` and the author admin-route redirect are navigation ergonomics, not the security boundary.
- Admin mobile navigation: below 768px the custom nav is a full-screen fixed drawer above the app header with its own brand and close button; the page stays single-column, body scroll locks while open, and no horizontal overflow occurs. See `docs/assets/admin-2026-12-22-custom-shell/articles-mobile-nav.png`.
- **Role-switch nav cache fix (23 Dec 2026):** the sidebar logout control is now a plain `<a href="/admin/logout">` instead of a Next `<Link>`, forcing a full document navigation that clears the client router cache. Before this, logging out from an admin account and signing in as an author reused the previously cached admin layout/RSC payload: the author saw all admin tabs (and admin user name) until a manual refresh. Live production Chromium verified repeated admin → author → admin → author switches with the correct tabs immediately and zero page errors.

### Custom admin shell (22 Dec 2026, ADR-0020)

- The owner asked for a custom, easier admin delivered tab by tab. The first phase replaces Payload's default navigation and dashboard while keeping Payload's forms, auth, and data. All existing tabs remain for admins, grouped as content / site / settings / administration; mobile uses a full-screen drawer.
- Authors now get an article-only workspace: only **المقالات** in the nav, `/admin` redirects to the articles list, and a verified-token route guard in `src/proxy.ts` redirects direct visits to other admin content routes (media, categories, tags, settings) to the articles list. `/admin/account`, login, and logout remain available. Media/video uploads and hashtag/category access continue through the article form APIs; collection/global access rules are still the security boundary.
- Field checkboxes render as iPhone-style switches inside full-width card rows (feature flags, homepage booleans, article flags). The article form keeps its existing tab semantics and all Lexical tools; the tab strip is styled as a compact segmented control, the title field is enlarged, and the editor toolbar remains fixed.
- The login form intentionally stays plain. Custom brand/nav/dashboard components and the admin theme are the only changed surfaces; list/edit/global views can be replaced with custom views in later phases without changing data or access.
- Screenshots: `docs/assets/admin-2026-12-22-custom-shell/dashboard-desktop.png`, `feature-flags-switches.png`, `article-create.png`, `dashboard-tablet.png`, and `articles-mobile-nav.png`.
- Admin cleanup (19 Dec 2026, owner request): the login is plain (no intro card/field icons/footer); Payload's API tab/view is hidden on every collection/global with `admin.hideAPIURL: true`; the site name from **إعدادات الموقع** now updates the admin wordmark, nav brand, and browser titles. See `docs/assets/admin-2026-12-19-simplified/login-simple-desktop.png` and `admin-dashboard-site-name.png`.

### Admin settings simplification (22 Dec 2026, ADR-0021)

- The owner asked for simpler settings with fewer options. Four settings forms now open with only their primary controls, while less-used fields stay available one click away inside bordered, rounded collapsible groups. No features, field names, or data paths were removed.
- Feature flags show five primary iOS-style switches; tag pages, trending page, related articles, share buttons, and reading time are under **إعدادات إضافية**. Design settings keep the preset and primary/secondary colors visible; font pairing, density, header style, and card style are under **خيارات إضافية**. Site settings keep name/description/logo/default OG visible; organization, contact, and policy fields are under **بيانات المؤسسة والسياسات**. Homepage keeps the breaking toggle, top layout, and sections visible; trending controls are under **الرائج الآن**.
- Groups use Payload `collapsible` fields with `initCollapsed: true`; the admin theme styles them as light cards with a clear label, description, hover state, and chevron. Child paths and APIs remain unchanged, and migration generation detected no schema changes.
- Chrome/CDP at 1600px confirmed the primary options, expansion behavior, and no horizontal overflow; API no-op saves preserved every field. Screenshots: `docs/assets/admin-2026-12-22-settings/feature-flags.png`, `design-settings.png`, `site-settings.png`, and `homepage.png`.

### Media tab gallery (22 Dec 2026, ADR-0022)

- The Media tab now opens as a responsive image-card gallery instead of a dense table. Cards show the thumbnail, alt text, filename, and image dimensions; the header shows the total and page, and the list controls (search, filters, pagination, create, bulk upload) remain Payload's.
- A **عرض الجدول / عرض الصور** button switches between the gallery and Payload's table. Table mode restores the columns control, row selection, and bulk edit/delete; the default remains the gallery.
- The relation-picker drawer used by **اختر من القائمة** in the article editor always keeps Payload's selectable table and hides the gallery. This preserves selecting an existing image for covers and inline image blocks.
- `MediaGallery.tsx` is a client component registered in Media's `beforeListTable` slot; shared card/toggle styles live in `admin-theme.css`. No media data, URLs, field config, or access rules changed. See ADR-0022.
- Screenshots: `docs/assets/admin-2026-12-22-media/media-gallery.png`, `media-gallery-mobile.png`, and `media-table.png`.

### Categories and Tags cards (22 Dec 2026, ADR-0022 pattern)

- A shared `TaxonomyGallery.tsx` client component gives both taxonomy tabs the same card/table system. Categories show the title, description, and parent name for child categories; Tags show the title, description, alias count, up to three alias chips, and a muted "لا يوجد وصف بعد" fallback. Cards hide a slug that simply duplicates the title.
- Each tab has a **عرض الجدول / عرض البطاقات** toggle. The default table remains available (and stays the only view inside relation drawers) for columns, row selection, and bulk actions. Category parent labels come from the stored breadcrumbs if Payload returns a parent ID instead of an expanded parent document.
- No category/tag fields, data, URLs, access rules, or schema changed. Chrome/CDP at 1600px and 390px confirmed 6 category cards (including سياسة → **داخل: أخبار**), 8 tag cards, table toggle, and no horizontal overflow.
- Screenshots: `docs/assets/admin-2026-12-22-taxonomy/categories.png`, `categories-mobile.png`, `tags.png`, and `tags-mobile.png`.

### Videos tab cards (22 Dec 2026, ADR-0022 pattern)

- `VideoGallery.tsx` adds a card view for uploaded article videos. Each card has a deterministic play tile with the format badge (MP4/WebM/Ogg), the video title, filename, and formatted size; filename and size lines use LTR isolation to render correctly inside the RTL admin.
- The same **عرض الجدول / عرض البطاقات** toggle restores Payload's table, columns, selection, bulk actions, and search. The article editor's video relation drawer keeps the selectable table and hides the video cards, matching the Media and taxonomy behavior.
- No video data, URLs, field definitions, or access rules changed. Chrome/CDP at 1600px/390px confirmed the card view, readable metadata, table toggle, and no horizontal overflow; the article video picker drawer showed its row table.
- Screenshots: `docs/assets/admin-2026-12-22-videos/videos.png`, `videos-mobile.png`, and `videos-table.png`.

### Content globals: Homepage, Breaking News, Header, Footer (22 Dec 2026, ADR-0023)

- Added `AdminRowLabels.tsx` client row-label components. Header navigation and Footer links show their visible labels; Footer columns show titles; social links show the platform; Breaking News rows show headlines; Homepage sections show the category + short design label (e.g. **أخبار · تصميم 2**), with a cached category-title lookup and fallback.
- Added Arabic array labels and `admin.initCollapsed: true` on Header navigation, Footer columns, Breaking News items, and Homepage sections so new page loads are compact. Payload's saved row-expansion preferences still take priority; the existing **طيّ الكل / إظهار الكل** controls remain.
- Footer copyright and social links now live in an initially collapsed **معلومات إضافية** group after the main columns. Homepage, section, Breaking News, quick-news, and trending descriptions were shortened to one-line hints.
- Field names, data paths, SVG/UI access rules, and public behavior are unchanged. No schema migration is needed. Chrome/CDP verified the compact 1600px views, the section/header/footer/breaking labels, a closed Footer extras group, and 390px checks with no horizontal overflow.
- Screenshots: `docs/assets/admin-2026-12-22-content-globals/homepage.png`, `header.png`, `footer.png`, `breaking-news.png`, `homepage-mobile.png`, `header-mobile.png`, and `footer-mobile.png`.

### Automatic homepage category sections (23 Dec 2026)

- The owner asked for a little homepage customization without manually adding every category. The homepage now has **إضافة أقسام التصنيفات تلقائيًا** (default on) and an **تصنيفات مستبعدة من الصفحة الرئيسية** relationship list.
- On every homepage/admin read, missing top-level categories are appended as section rows in the same `navOrder`/creation order used by the header, up to 8 total sections. Existing rows keep their design, order, and optional child-category targeting; auto-added rows default to `cards`, limit 4, and subcategory chips on.
- Removing a section row while automatic mode is on stores that category in **تصنيفات مستبعدة من الصفحة الرئيسية**, so it stays removed on subsequent reads. Clearing that exclusion (or adding the category back as a row) restores it. Turning automatic mode off preserves the stored rows and stops auto-add/exclusion tracking.
- The section array label now marks auto-generated rows with **تلقائي** alongside their short design label. No manual article counts changed. Implemented in `src/features/homepage-sections/auto.ts` with hook wiring in `src/globals/Homepage.ts`; migration `20261223_120311_add_automatic_homepage_sections`; unit coverage in `tests/unit/homepage-sections-auto.test.ts`.

### Ticker sources and instant breaking news (23 Dec 2026)

- Added per-bar source controls in **الصفحة الرئيسية**: `topBarSource` for the animated **آخر الأخبار** bar and `tickerSource` for **على مدار الساعة**. Both default to `both` (breaking headlines + latest articles) and also offer `breakingOnly` and `latestOnly`. The breaking-only top bar is labelled **الأخبار العاجلة**.
- Replaced the old visible array with one **إدارة الأخبار العاجلة** block at the top of the page: add form, current active headlines, inline **تعديل**, and **حذف** with confirmation. The raw `items` array field is hidden from the admin form. Each action calls an admin-only endpoint (`quick-add`, `quick-update`, `quick-delete`) that saves immediately, triggers the normal hooks/purge, and reloads the saved document; no global Save click is needed. A newly created row appears at the top because quick-news rows are sorted newest-added first on save/read and public normalization; editing preserves the original `addedAt`, so it does not extend the 24-hour life.
- Added the scheduled Payload task `pruneExpiredBreakingNews` (every 5 minutes on the default queue) to physically remove rows older than 24 hours without an admin save. Reads still hide expired rows immediately at 24 hours, so the visible expiry is exact while storage cleanup runs on the schedule.
- Admin-only edit/delete restrictions remain enforced server-side: guests and authors get 403 from the quick action endpoints, unsafe URLs are rejected, and existing `breaking`/`showBreaking` gating still applies. Migration `20261223_121600_add_homepage_ticker_sources` adds the two source enums/columns plus the Payload job metadata/enum updates required by the scheduled task; unit tests cover source mapping, newest-first ordering, add/edit/delete authorization and updates, read filtering, and cleanup.
- Hydration fix: Payload wraps the whole global edit view in a `<form>`, so the first version of the manager's nested add/edit `<form>` elements produced React error #418 (invalid nested forms), which reset the React tree and dropped the just-added headline. The manager now uses non-form `div` groups and `type="button"` controls with Enter-key handling; add, edit, delete, and both homepage bars were verified live in production Chromium against a freshly migrated/seeded database with zero console/page errors.

### Author breaking-news and profile permissions (23 Dec 2026, ADR-0028)

- Authors now get **الأخبار العاجلة** and **ملفي الشخصي** under **مساحة الكاتب** in the custom admin nav, alongside **المقالات**. The same single breaking-news manager block, newest-first ordering, 24-hour expiry, and scheduled cleanup apply to authors; the global update access and quick-add/quick-update/quick-delete endpoints accept both authors and admins (guests still 403).
- **ملفي الشخصي** links to the author's own Payload user edit page. The **الملف الشخصي** group is open by default and exposes the display name controls, job title, bio, and profile picture. `jobTitle`, `bio`, and `avatar` use `selfOrAdminField`; role changes remain admin-only, ownership is enforced by `usersRead`/`usersUpdate`, and the proxy allows only the author's own user id. The plus button next to **الصورة الشخصية** opens the media create drawer, so an author can upload a new PNG/JPG/WebP/AVIF without the Media admin tab.
- Live production Chromium verification with a fresh migrated/seeded DB: author nav showed the right links; author add/edit/delete of a breaking headline succeeded with both homepage tickers updated; the author saved new jobTitle + bio + uploaded PNG avatar from the profile form (200) and `/authors` displayed all three with zero console/page errors. API tests also prove another user's record is denied and `role` remains `author`.

### Users and Pages cards (22 Dec 2026, ADR-0022 pattern)

- `UserGallery.tsx` shows each staff account as a card with an initial avatar, name, role badge (مسؤول/كاتب), LTR-isolated email, and editorial title. `PageGallery.tsx` shows each page with an icon, title, published/draft badge, path, and LTR last-update date.
- Both tabs open in cards and retain a **عرض الجدول / عرض البطاقات** toggle for Payload's table, columns, selection, filters, search, and bulk actions. The table remains the only view inside relation drawers.
- The Users edit form now keeps name/role visible and puts the optional job title, bio, and avatar inside an initially collapsed **الملف العام** group, matching the settings simplification pattern. No fields, data, access rules, or schema changed.
- Chrome/CDP verified 3 user cards, 4 page cards, role/status badges, table toggles, 390px layouts with `scrollWidth === innerWidth === 390`, and the closed user profile group.
- Screenshots: `docs/assets/admin-2026-12-22-users-pages/users.png`, `users-mobile.png`, `user-edit.png`, `pages.png`, and `pages-mobile.png`.

### Forms, Form Submissions, and Redirects cards (22 Dec 2026, ADR-0022 pattern)

- One shared `RecordGallery.tsx` component renders cards for Forms, Form Submissions, and Redirects. Forms show title, field count, submit button, and date; submissions show the form title, a two-value preview, and date; redirects show the old path, 301/302 badge, destination path, and date. All three retain a **عرض الجدول / عرض البطاقات** toggle for the Payload table.
- Form titles for submission cards use the inline relationship when present and otherwise a cached public `/api/forms` lookup. No plugin field/access/schema behavior changed; the search plugin's own list action is intentionally untouched.
- Chrome/CDP verified one form card, one form-submission card titled **نموذج التواصل**, two redirect cards, all table toggles, and 390px redirect cards with no horizontal overflow.
- Screenshots: `docs/assets/admin-2026-12-22-forms-redirects/forms.png`, `form-submissions.png`, `redirects.png`, and `redirects-mobile.png`.

### Search Index cards with reindex intact (22 Dec 2026, ADR-0022 pattern)

- `RecordGallery` gained a `search` kind: the index opens with result cards showing the title, category badge, two-line excerpt, and date, while pagination and the table toggle remain available.
- The search plugin's **إعادة الفهرسة** action is preserved by re-declaring its `views.list.actions` entry in the search overrides. Passing the Articles labels object fixes the reindex menu to show **المقالات** and **جميع المجموعات** instead of `articles`.
- No sync hooks, indexed data, or schema changed. Chrome/CDP verified the 10 cards on page 1, table toggle, reindex menu labels, and 390px no-overflow layout.
- Screenshots: `docs/assets/admin-2026-12-22-search/search.png` and `search-mobile.png`.

### Article editor polish (22 Dec 2026, ADR-0024)

- Added a live **إحصائيات النص** strip after the article body showing word count, character count, and estimated reading time, computed from the current Lexical state with the same helpers used by the public site. It is a Payload `ui` field, so no article column or API shape changed.
- The article writing surface now has a 420px minimum height on desktop (300px on mobile). Existing alignment and indentation choices from the toolbar now render publicly through `lexical-align-*` and `lexical-indent-*` classes and `.prose-rtl` CSS.
- Existing Lexical tools, fixed toolbar, inline video block, tabs, title/SEO fields, media/video pickers, and author access rules are unchanged. No experimental table/color features were added.
- Chrome/CDP verified live stats (0 → 11 words / 64 characters / قراءة في دقيقة واحدة), the 420px editor height, and seven justified paragraphs on a public article with no horizontal overflow at 1600px.
- Screenshots: `docs/assets/admin-2026-12-22-editor-polish/article-editor-stats.png` and `article-body.png`.

### Final admin acceptance audit (22 Dec 2026)

- Admin: all **19** custom-nav sections open at their requested paths at 1600px, with card views on Media (10), Videos (1), Categories/Tags (6/8), Pages (4), Users (3), Forms (1), Search (10), and Redirects (2). Form Submissions had no rows in the local database at audit time.
- Mobile: all 19 admin pages plus article create measure `scrollWidth === innerWidth === 390`; article create keeps its tabs, stats field, toolbar, and a 300px writing surface.
- Settings: Site, Design, and Feature Flags advanced groups start collapsed; Feature Flags shows its five primary switches at 46×27px with a 999px radius. Homepage sections/trending, Header rows, Breaking News rows, and Footer columns/extras start collapsed with readable labels.
- Author: `/admin` and all 17 other admin section routes redirect to Articles; the author nav contains only `المقالات`; create and own article 2 open with the 420px editor/stats; another author's article 4 redirects to Articles; `/admin/account` remains available.
- Final checks: typecheck, **207 unit tests**, **34 integration tests**, current production build/restart, and the no-schema-change migration check pass. Screenshots: `docs/assets/admin-2026-12-22-final-audit/dashboard.png`, `article-create.png`, `dashboard-mobile.png`, `article-create-mobile.png`, and `author-articles.png`.

### Automatic header categories and hashtag reuse (22 Dec 2026, ADR-0025)

- The article hashtag field now opens a suggestion dropdown while typing, searches title normalized key/aliases through `GET /api/hashtags?q=`, marks existing tags **موجود** / already-selected **مضاف**, and adds the selected existing tag directly. `POST /api/hashtags` reuses a matching key and then a matching alias before creating anything. Blur no longer auto-creates a tag.
- Header now loads categories automatically from the categories collection: up to eight top-level categories plus **المزيد** for the rest, recursive parent/child dropdowns, and no duplicate manual category links. **روابط إضافية** remains for home/about/contact/trending and other manual links.
- Admin controls: Header `showCategories` and `categoriesPosition` (`after` / `before` / `only`); Category **ترتيب الظهور في الترويسة** (`navOrder`) controls order for roots and children.
- Frontend: desktop category parents use hover/focus dropdowns, **المزيد** is a two-column disclosure panel, and the mobile menu uses nested accordions. The header wraps instead of overflowing and keeps the brand text intact when the menu is crowded.
- Category create/update/delete hooks now call `purgeEverything()` because the automatic header appears on every public page; the 300s Cloudflare TTL remains the fallback.
- Chrome/CDP: normal 9-item header, hover **أخبار** → **سياسة**, 390px mobile accordion (**كل أخبار** / **سياسة**), a temporary 10-root category set showing eight roots plus **المزيد** with two roots and a child, then cleanup back to six categories. No horizontal overflow at 1600/1440/1280/1100/1024/960/900/768/390.
- Migration `20261222_124445_add_header_categories_and_nav_order` adds `categories.nav_order`, `header.show_categories`, `header.categories_position`, and its enum. All **14** migrations applied cleanly on a fresh temporary PostgreSQL database.
- Final checks for this pass: typecheck, **211 unit tests**, **35 integration tests**, production build/restart. Screenshots: `docs/assets/frontend-2026-12-22-header-categories/header-1600.png`, `header-more-open.png`, `header-mobile-news-open.png`, and `docs/assets/admin-2026-12-22-hashtag-suggestions/hashtag-suggestions.png`, `hashtag-picked.png`, `header-admin.png`, `category-admin.png`.

### Author cards/pages and reference-style header menus (22 Dec 2026, ADR-0026)

- The owner rejected the first boxed/banner author pass. Final `AuthorCard` is unboxed: no border, tinted panel, shadow, top bar or pills; plain avatar/initials, name, role text, bio, count text and arrow CTA. The grid variant is used on the homepage and `/authors`; the compact sidebar variant is used in the article rail.
- `/authors` is an open typographic header with a plain author/article count line and bottom rule. Author profiles are an open avatar/name/role/bio header with a bottom rule, then the works grid; the banner, overlapping avatar, boxed hero and pill CTA were removed. Works and SEO/canonical behavior are unchanged.
- Header/mobile arrows use a filled `CaretDownIcon`; category dropdowns are flat white panels with a 3px primary top rule, separated rows, square corners and dark text. **المزيد** follows the same flat treatment. The arrow/accent use the site primary token (currently red) rather than the reference's hard-coded orange so design presets remain consistent.
- Chrome/CDP: `/authors` at 1600 had three equal unboxed cards (256px); mobile 390 had no overflow. Profile header measured 248px with no banner, mobile measured `scrollWidth === innerWidth === 390`; the article rail rendered the borderless compact card; homepage authors stayed consistent. A temporary three-child **أخبار** menu (`سياسة`, `اقتصاد`, `تقارير`) confirmed row separators and was removed.
- No schema, permissions, or SEO changes. Typecheck, production build/restart, **211 unit tests** and **35 integration tests** pass. Screenshots: `docs/assets/frontend-2026-12-22-authors/` and `docs/assets/frontend-2026-12-22-header-dropdown/`.

### Editor automation, inline video, and per-article SEO

- `payload.config.ts` uses the Lexical default feature set plus `FixedToolbarFeature()` and `BlocksFeature({ blocks: [videoEmbedBlock] })`. The persistent toolbar plus the `/` command menu expose headings, lists/checklists, links, media uploads and «فيديو مضمّن»; the custom placeholder points editors to `/`. A hiding bug in Payload's off-screen Lexical overlays (drag/link menus parked to the far left) previously created a page-level horizontal scrollbar; `admin-theme.css` now clips the editor scroller horizontally, and the article editor measures `scrollWidth === innerWidth` at 390px.
- `backend/src/features/article-video/videoEmbedBlock.ts` defines the `videoEmbed` block with an uploaded `videos` document or a validated URL (same YouTube/Vimeo/direct HTTPS allowlist), optional title and caption. `RichText` + `InlineVideo` + `VideoPlayer` render it inside the body through the same click-to-play facade; no iframe loads before reader activation, and invalid sources fail validation. The block is available in the fixed toolbar and slash menu.
- `meta.keywords` is a new SEO-plugin field on articles and pages. `lib/seo/keywords.ts` parses comma/Arabic-comma-separated lists, strips `#`, dedupes and emits `<meta name="keywords">` via the Next Metadata API. For articles, `autoFillArticleSeo` fills SEO title/description/keywords/image from title/excerpt/tag titles/cover on save, keeps syncing untouched fields, preserves manual edits and resets a cleared field to automatic. Authors can edit these fields on their own drafts. JSON-LD, OG `article:tag`, and news sitemap keywords remain tag-driven; the meta keywords field is an owner request and major engines ignore the tag.
- The media dropzone and relationship fields now have clearer upload affordances and help copy; the article content help mentions fixed toolbar, `/` commands, uploads, and the video block.
- **Follow-up (19 Dec 2026, ADR-0010):** the article editor was simplified into content/advanced/SEO tabs, the cover image became an upload field, direct video uploads were added through the `videos` collection, hashtags use a custom chip/input field, related articles are automatic, and the excerpt auto-fills when empty. The earlier "uploaded video files remain out of scope" note in section 4 below is superseded.

### Homepage

- `NewsTickerBar` adds a server-rendered animated transparent bar at the top of the homepage with the top 10 ticker stories (headline/time, with plain red "عاجل" labels on breaking rows) and a plain red "آخر الأخبار" label. The marquee is CSS-only with no client JavaScript; the visible pause/resume button was removed at the owner's request; hover/focus pauses it; the duplicate list is `aria-hidden` and non-focusable; `prefers-reduced-motion` disables animation and exposes a scrollable static strip.
- `NewsTicker` now renders as the **left hero rail** with no container background or outer border. The header shows the title on the right and the plain red "آخر الأخبار العاجلة" label on the left; the red title underline and row separators remain as editorial rules. Content is still latest 8 published articles plus breaking stories inside the 24-hour window, newest first; newest breaking gets the accent bar/highlight; rows show 24-hour times and quiet separators, no images. It uses one column and stretches to hero height on desktop, stacking after the lead story on mobile. `breaking` + `homepage.showBreaking` control the breaking markers.
- `LeadStory`: large main-story image, category kicker, type/video badges, headline, standfirst, linked byline/time; its image always gets `priority`. It sits on the right of the left-ticker/right-lead hero grid.
- `StoryList`: in the `classic` top layout, "أخبار أخرى" secondary stories form a compact two-column media strip below the hero (one column on mobile).
- `SectionHeader`: consistent section rules/accent bar, linkable titles, and accessible "المزيد" links.
- Trending "رائج الآن" spans the content width, with two-column ranked rows on desktop; pinned/active/fallback order retained.
- Homepage category grids use an adaptive 1–4-column layout based on article count.
- **Homepage top layout (19 Dec 2026, ADR-0012; automatic content ADR-0019):** `homepage.topLayout` adds a new default `leadListCards` design: main story as the large overlay feature, 3 side "أخبار أخرى" rows with a compact gap, and 4 cards below; on desktop the feature card ends at the same height as the 3-row stack. The lead articles are automatic: newest published articles from all categories, de-duplicated, max 8 (the old manual main/secondary story fields were removed). No visible heading; the animated top bar remains. The `classic` option keeps the previous hero, "على مدار الساعة" ticker rail, and "أخبار أخرى" strip. Admin path: **الصفحة الرئيسية → تصميم أعلى الصفحة**.
- **Manual breaking headlines (19 Dec 2026, ADR-0013/ADR-0014):** "على مدار الساعة" is restored as a transparent left rail beside the new top block on desktop (above 1100px, max five rows to match the top height; it stacks below on narrower screens; classic still keeps its left rail). One admin-only global, **الأخبار العاجلة** (`breaking-news`), holds ordered short headlines with optional safe links; the same rows appear in the animated top bar and ticker, so editors enter them only once. No article is required. Breaking rows respect the `breaking` flag and `homepage.showBreaking`. The top bar marquee now moves left-to-right per owner request.
- **Homepage section designs (19 Dec 2026, ADR-0011; podcast carousel refined by ADR-0015; subcategory chips by ADR-0016):** each homepage category section can now select `cards` (the default grid) or one of six owner reference layouts — feature + list + cards, mixed media/video, translated-press + side panels, video mosaic, documentaries, and podcast carousel — from **الصفحة الرئيسية → أقسام التصنيفات → تصميم القسم**. The new designs automatically own their article counts (8/8/6/5/4/5); the manual count field appears only for `cards`. The designs use existing tokens and category/article data; a section can target a child category and its content stays in that hierarchy, `showSubcategories` adds or hides immediate child chips on any design, `pressPanels` accepts two optional side categories, video designs show a play badge only for video articles (including inline video blocks) as an indicator, the card opens the article normally (the video is watched there), and the podcast layout uses a manual, no-autoplay cyclic 3D coverflow with square flanking buttons. See `docs/assets/frontend-2026-12-19-section-designs/` for the six desktop/mobile screenshots; the refined podcast carousel is in `docs/assets/frontend-2026-12-20-podcast/`.
- **"كتّاب المنصة"** author strip after the category sections: up to 4 staff with published works, cards linking to author profiles and `/authors`.
- Article grids now show the linked author in the card metadata; the lead story also links the byline.
- The hero main avoids repeating the newest breaking article.
- In the `classic` layout, the ticker's separate "أحدث الأخبار" list was removed because the ticker is the latest-news feed. The top bar repeats the newest headlines for quick scanning; this is intentional.

### Public authors and works

- `/authors`: directory of public staff (admin/author accounts with at least one published article), showing initials/avatar, name, job title, bio, work count, and profile links.
- `/author/{id}/{name-slug}`: public profile with avatar/initials, name, job title, bio, work count, and a paginated works grid. `/author/{id}` and wrong/missing slugs 308 to the canonical profile; invalid pages/users 404.
- Public profile fields on `users`: `jobTitle`, `bio`, `avatar` (admin-managed). The Users REST surface stays private; the server-only author helper projects only safe fields and never email/session/lock data.
- Article `author` relationship ids are read-public so cards/bylines can link; the user record is not populated for guests.
- Article page: linked byline with avatar/job title, a sidebar author card, and the author's latest works. The profile author page JSON-LD is `ProfilePage` + `Person`; article `Person` JSON-LD includes the profile URL.
- Author pages and `/authors` are in `/sitemap.xml`; public profile changes purge the directory, homepage, sitemap, old/new author URL, and authored article pages.
- `AuthorAvatar`, `AuthorCard`, `AuthorsSection`, `formatArticleCount`, and `authorPath()/authorPagePath()` support the UI and URLs.

### Article reading layout (redesigned)

- Wider shell (72rem) with a centered header (60rem), 16:9 hero (70rem), and a 48rem body beside a sticky author rail on desktop; stacked at ≤1120px.
- Header: breadcrumb, category kicker, type/video badge, large H1, standfirst, byline row with linked avatar/name/role, dates/reading time, and share bar.
- Body: Arabic prose typography (~1.1rem / ~1.95 line-height), figure/image captions, tags in the main column.
- Author rail: public author card (avatar, role, bio, work count, profile link) and up to 3 latest works by the same author as compact text rows.
- Related articles and back-to-category link remain below; all existing flag behavior is retained.

### Article video

- **Inspected state:** the repository had no video field on users or articles, and `media` accepts images only (JPEG/PNG/WebP/AVIF). No seeded article contained video.
- Added optional `videoUrl` + `videoTitle` on articles. Allowed sources: YouTube watch/youtu.be/Shorts/Embed/Live, Vimeo, and direct HTTPS MP4/WebM/Ogg. HTTP, credentials, invalid IDs, non-video URLs and arbitrary providers are rejected in the article hook.
- Click-to-play facade uses the article cover as poster; the YouTube/Vimeo iframe loads only on click using `youtube-nocookie.com`/Vimeo DNT, or a native `<video>` for direct URLs. A close control returns to the facade.
- **Designed player (28 Dec 2026):** the cover shows a large accent play button, the video's own title, and its length or provider. Uploaded and direct files replace the browser controls with `DirectVideoPlayer`; without a cover image, an uploaded file shows its own first frame. Uploaded files load only metadata before playback; direct links on other hosts, YouTube and Vimeo still get no request until the reader presses play. YouTube/Vimeo keep their own controls, and the close button sits below the frame.
- Cards/lead/article header show a "فيديو" marker. Video articles use the player in the hero slot; normal articles keep the hero image.
- **Not implemented in that pass:** uploading video files through `media`. That needed a separate storage/transcoding/size/backup decision (ADR-0009); direct uploads were later added through the separate `videos` collection without transcoding (ADR-0010).

### Media and cards

- `MediaImage` supports fixed-ratio `cover` frames; cards use them to avoid uneven heights and CLS.
- `ArticleCard` grid cards on the default **`flat`** style now use a borderless editorial treatment: no outer card border/background/padding, smooth larger image corners, a 3:2 media frame, a compact kicker row, clamped title/excerpt, and metadata anchored to the bottom of equal-height cards. Grid gaps were increased so the section reads as an airy editorial layout rather than a field of boxes.
- Existing `bordered` and `elevated` card styles remain selectable; the current site and seed now use `flat`. Card hover is limited to a smooth image scale and title color change (no added border or box shadow); motion respects `prefers-reduced-motion`.
- Card metadata now links the author; the author-page grids omit the byline to avoid repeating the person.

## 3. Verification

- `npm run typecheck`: passed.
- `npm test`: 211 unit tests passed (including author URL builders, the video URL parser, keyword parsing, header category ordering/merging and the eight-category cap, homepage section design/top layout normalization, automatic homepage top lead selection and breaking avoidance, shared section chip construction and sibling navigation, custom color validation, quick-news normalization/expiry/timestamp stamping, and SEO autofill/override/reset behavior).
- `npm run test:int`: 35 HTTP integration tests passed (including author pages/PII checks, article author JSON-LD + sitemap, hashtag suggestion/alias reuse, hero and inline video validation/rendering, auto SEO sync/override/reset, author SEO editing, the light branded admin login/dashboard shell plus icon assets, the homepage top layout + classic switch with removed manual top fields, manual breaking headlines merged into one bar/ticker list, and all six homepage section layouts).
- `npm run build`: passed (re-run after final changes before delivery).
- All fourteen migrations (initial, author profile fields, article video fields, flat card-style DB default, direct video uploads, article/page SEO keywords, homepage section designs, homepage top layout, quick ticker/breaking globals, the merge dropping the separate ticker tables, section subcategories/custom colors, quick-news expiry timestamps, removal of the manual homepage top-story fields, and header category navigation/category order) applied cleanly on a fresh PostgreSQL database; the existing local DB used direct schema sync during development, and the committed header/category migration was verified on the fresh database.
- Chrome checks at 1440px and true 390px mobile; CDP `scrollWidth === innerWidth` for the homepage, author pages, and article.
- Mobile menu, author directory/profile, article two-column rail, and ticker were visually reviewed.
- CDP checks on the new homepage: `news-ticker-marquee` is the computed animation; hover/focus pauses it; no pause button is rendered; the duplicate track is `aria-hidden` with non-focusable links; `prefers-reduced-motion: reduce` disables the animation and keeps the content accessible; 390px has no horizontal overflow.
- Final visual cleanup verified in Chrome: computed backgrounds for `.news-ticker-bar`, `.news-ticker-bar-label`, and the `.news-ticker` rail are transparent (`rgba(0, 0, 0, 0)`); the outer ticker bar/rail borders and the label pill backgrounds are removed, and the pause button is removed. The red title rule and row separators remain as editorial rules.
- Card style verified in Chrome: default `flat` cards compute to border 0, padding 0, transparent background, a 3:2 media frame with smooth corners, and wider grid gaps; `bordered` still renders a 1px box with padding, and `elevated` still renders a box with its shadow when those styles are selected. The card's title link and kickers remain keyboard reachable, and reduced-motion still suppresses hover transitions.
- Admin/login checked in Chrome at 1440/390 and in the custom-shell pass: light theme and Noto Sans Arabic; the plain login form, site-name wordmark and browser titles work; the custom grouped nav/dashboard render at 1600 and the nav opens at 1440; the mobile drawer covers the viewport above the header, has its own close button, and has no horizontal overflow; field switches compute to 46×27px with a 999px radius; article tabs render as a compact segmented row. Integration tests verify the admin dashboard, author route redirects, and author nav containing only Articles. `/admin-icons/*.svg` returned 200. The final acceptance audit walked all 19 admin sections at 1600px and 390px, confirmed 19 nav entries, zero horizontal overflow, collapsed advanced groups, five visible Feature Flags switches, the 420px/300px editor heights, and the author-only Articles workspace with all 17 other section routes redirecting to Articles.
- Header/category and hashtag verification: the article editor showed existing-tag suggestions with **موجود** states and selected an existing tag without creating a new one; the header rendered nine top-level links with a hover/focus **أخبار** → **سياسة** dropdown, a 390px mobile accordion (**كل أخبار** / **سياسة**), and after a temporary 10-root category set, eight roots plus **المزيد** with the remaining roots and a child. The test categories were removed and the header returned to six categories. No horizontal overflow at 1600/1440/1280/1100/1024/960/900/768/390, and the brand stayed full width with the crowded menu. Admin showed the Header show-categories/position controls and the Category order field. Screenshots: `docs/assets/frontend-2026-12-22-header-categories/` and `docs/assets/admin-2026-12-22-hashtag-suggestions/`.
- Editor automation checked in production Chrome: the fixed toolbar renders; `/` lists headings, checklists, lists, upload and «فيديو مضمّن»; inserting the video block shows URL/title/caption fields; the video block renders inline with the facade; article create measures `scrollWidth === innerWidth` at 390px. The fixed-toolbar placeholder is Arabic.
- SEO autofill checked in API and Chrome: saving a tagged/published article produced meta title, truncated description, tag-derived keywords («الثقافة») and cover image; `meta.keywords` changed through a manual override, stayed custom after the title changed, and reset to automatic when cleared. A public article page emitted `<meta name="keywords" content="الثقافة"/>`. The author-own-draft SEO edit test passes.
- Header `centered` and the `bold` preset were checked earlier and restored; the latest local check shows the site using `bold / sans / comfortable / standard / flat` with no custom primary/secondary colors (the seed default remains `classic`).
- The video facade was clicked in Chrome/CDP and inserted only the privacy-enhanced YouTube iframe after activation; the temporary test URL was then removed from the article.
- Homepage section designs checked in Chrome/CDP at 1440 and 390: all six selected layouts rendered with their distinct structures, no horizontal overflow, the active podcast slide was centred (`activeCenterOffset = 0`), and play badges only appeared while the temporary video URLs were present; the homepage, article video URLs, and section layouts were restored afterward. The integration fixture stored `limit: 2` for every new design and still rendered all full designs, proving counts are automatic. Screenshots: `docs/assets/frontend-2026-12-19-section-designs/`.
- Section play indicators checked in Chrome/CDP: play badges appeared only for temporary video articles and did not intercept the card link; clicking the badge area navigated to the article normally, and no video/iframe/dialog is loaded on the homepage. Temporary article/homepage changes were restored.
- Homepage top layout checked in Chrome/CDP at 1440 and 390: the default `leadListCards` design rendered 3 side rows, 4 bottom cards, and the main feature title with no horizontal overflow; the integration test switched between `classic` and `leadListCards` and restored the original homepage. Screenshots: `docs/assets/frontend-2026-12-19-home-top/`.
- Restored ticker and merged quick-news admin page checked: the "على مدار الساعة" rail renders beside the new top layout on desktop (and stacks below on narrower screens); the integration test creates, validates, renders, and restores one manual breaking-headline list used by both the bar and ticker, and confirms the old ticker page is 404; Chrome confirmed the single admin menu entry/button.
- Desktop top check after the placement tweak: "على مدار الساعة" sits in the left rail beside the feature/cards block (above 1100px), the rail shows five rows, the feature remains equal in height to the 3-row stack, the top shell height matches the rail without overflow, and the marquee computed `animationDirection` is `reverse`.
- Podcast carousel check after the presentation fix: at 1440 the active card is centered (x-center 720) with full opacity and a white ring; side cards render left/right at 0.48 opacity and scale 0.9; three cards rendered because the category had only two posts (the cross-category filler was later removed by ADR-0016). Screenshot: `docs/assets/frontend-2026-12-20-podcast/podcast-desktop.png`.
- Cyclic 3D podcast carousel check: 1440/1024/768/390 have no horizontal overflow; the active card is centered (x-center 720 at 1440) with full opacity; previous/next cards are rotated 3D and dimmed; three next clicks move the old center left, bring the right card to center, and wrap back to the first slide. Screenshots: `docs/assets/frontend-2026-12-20-podcast/podcast-3d-desktop.png` and `podcast-3d-mobile.png`.
- Subcategory/color check (20 Dec 2026): on the news section Chrome showed the active أخبار chip plus سياسة; switching `showSubcategories` off removed the child chip; a temporary politics-only section showed only category 2 content; a temporary podcast section using أخبار showed the سياسة chip; with showSubcategories on and no children the podcast/video design keeps its "all" link. Custom primary #1E3A8A / secondary #B91C1C saved through the admin color picker and changed the root CSS variables; `#FFFF00` was rejected for low contrast; the original settings were restored. Screenshots: `docs/assets/frontend-2026-12-20-subcategories-colors/home-news-chips.png`, `home-podcast-category.png`, and `docs/assets/admin-2026-12-20-colors/design-settings.png`.
- Rendering-performance pass (20 Dec 2026): switched the local owner site from `next dev` to the production build; warm production home TTFB measured 146-184 ms (from 226-249 ms before the query-plan change, with dev-mode home at 2.7 s). Homepage queries now run latest/breaking/trending-pins/sections together, trending pin IDs use one query, and the latest result fills top/trending fallbacks. A before/after Chrome content snapshot matched exactly; no visible layout change.
- Breaking-news expiry + child-chip check (20 Dec 2026): the stale manual headline (older than 24 hours) was removed from the public API/homepage after deploy; new rows get an automatic `addedAt` timestamp, expired rows are hidden from reads, and an expired row temporarily injected by the integration test did not render. A section targeting a child category can now use sibling categories as chips when the child has no children of its own; the existing data has only one subcategory (`سياسة` under `أخبار`) so other sections still have no subcategory chip row until more child categories are created.
- Automatic top lead check (20 Dec 2026): the homepage global API no longer exposes `mainStory` or `secondaryStories`; Chrome/CDP after deploy showed the top feature as the newest article and the three side rows plus four cards as the next seven newest articles from mixed categories. Unit coverage includes automatic lead selection, active-breaking avoidance, 8-item fill and empty states. The integration homepage test now asserts the manual fields are absent. Screenshots: `docs/assets/frontend-2026-12-20-auto-top/home-top-desktop.png` and `home-top-mobile.png`; migration adds removal of the obsolete column/relationship rows.

### Final screenshots (production build)

- [Admin login — desktop](assets/admin-2026-12-19-simplified/login-simple-desktop.png) — plain form with only the site-name wordmark.
- [Admin login — mobile 390px](assets/admin-2026-12-19-simplified/login-simple-mobile.png) — plain form with no overflow.
- [Admin dashboard — site name](assets/admin-2026-12-19-simplified/admin-dashboard-site-name.png) — nav brand follows `site-settings.siteName`.
- [Admin dashboard — desktop](assets/admin-2026-12-19/dashboard-desktop.png) — light shell with brand nav, greeting and quick actions.
- [Admin dashboard — mobile 390px](assets/admin-2026-12-19/dashboard-mobile.png) — stacked dashboard.
- [Admin author dashboard — desktop](assets/admin-2026-12-19/author-dashboard-desktop.png) — author view with admin-only globals hidden.
- [Admin articles list — desktop](assets/admin-2026-12-19/articles-list-desktop.png) — light table, active nav, search/filter controls.
- [Admin media upload — desktop](assets/admin-2026-12-19/media-upload-desktop.png) — upload dropzone with upload icon and primary file picker.
- [Admin media upload — mobile 390px](assets/admin-2026-12-19/media-upload-mobile.png) — stacked upload/form.
- [Admin article editor — desktop](assets/admin-2026-12-19/article-editor-desktop.png) — light editing form with fixed toolbar and video block.
- [Final admin dashboard — desktop](assets/admin-2026-12-22-final-audit/dashboard.png) — final 19-section nav, counts, latest articles and shortcuts.
- [Final admin dashboard — mobile 390px](assets/admin-2026-12-22-final-audit/dashboard-mobile.png) — responsive summary and latest list.
- [Final article create — desktop](assets/admin-2026-12-22-final-audit/article-create.png) — tabs, fixed toolbar and live stats panel.
- [Final article create — mobile 390px](assets/admin-2026-12-22-final-audit/article-create-mobile.png) — stacked form with 300px editor.
- [Final author Articles workspace](assets/admin-2026-12-22-final-audit/author-articles.png) — Articles-only nav and own articles list.
- [Editor toolbar — desktop](assets/editor-2026-12-19/editor-toolbar.png) — formatting toolbar, validated video block fields and inline SEO fields.
- [Editor commands — desktop](assets/editor-2026-12-19/editor-commands.png) — `/` command menu with headings, checklists, lists, upload and «فيديو مضمّن».
- [Article SEO auto-fill — desktop](assets/editor-2026-12-19/article-seo-auto.png) — auto-filled SEO title/description, tag-derived meta keywords and cover share image.
- [Inline article video — desktop](assets/editor-2026-12-19/article-inline-video.png) — validated video block rendered inside the public article body with caption and click-to-play facade.
- [Admin design settings — desktop](assets/admin-2026-12-19/design-settings-desktop.png) — light select fields/actions.
- [Homepage — desktop (earlier pass, classic top)](assets/frontend-2026-12-19/home-desktop.png) — animated transparent top news bar, transparent left ticker rail, right lead story, secondary strip, trending, category grids with borderless editorial cards, authors strip.
- [Homepage top — desktop](assets/frontend-2026-12-19-home-top/home-top-desktop.png) — new default `leadListCards` top: main feature right, 3 side rows, 4 cards below, animated top bar retained, restored "على مدار الساعة" left rail.
- [Homepage top — mobile 390px](assets/frontend-2026-12-19-home-top/home-top-mobile.png) — single-column top layout with no horizontal overflow.
- [Article cards — desktop](assets/frontend-2026-12-19/cards-desktop.png) — close-up of the new borderless, smooth-cornered card grid.
- [Homepage — mobile 390px](assets/frontend-2026-12-19/home-mobile.png) — single-column flow.
- [Authors directory — desktop](assets/frontend-2026-12-19/authors-desktop.png) — public staff cards.
- [Author profile — desktop](assets/frontend-2026-12-19/author-profile-desktop.png) — profile header, works grid using borderless cards.
- [Author profile — mobile](assets/frontend-2026-12-19/author-mobile.png) — mobile author header/works.
- [Mobile menu](assets/frontend-2026-12-19/mobile-menu.png) — accessible full-screen dialog with icon close.
- [Article — desktop](assets/frontend-2026-12-19/article-desktop.png) — wide header, byline, share bar, hero, body + author rail, related cards.
- [Article — mobile](assets/frontend-2026-12-19/article-mobile.png) — stacked mobile reading layout.

These screenshots use the dev seed's placeholder imagery. No fake video is part of the final seeded content; the inline-video screenshots were captured from a temporary demo article that was deleted, and the seeded content was not changed.

## 4. Known follow-ups

- Uploaded video files are now supported through the local `videos` collection (ADR-0010): MP4/WebM/Ogg, 200 MiB, no transcoding or thumbnails; see [`docs/10-media-storage.md`](10-media-storage.md). Caddy body limits and disk/backup growth must be watched before launch.
- The top news bar no longer has a visible pause control (owner request); hover/focus pause and the reduced-motion fallback remain. Revisit WCAG 2.2.2 pause-control coverage before launch.
- Author profile images currently use seeded initials; real portraits can be assigned through the admin avatar field.
- Author byline snapshots (`authorName`) may differ from a renamed profile until an article is saved; the profile page and article author box use the live profile.
- Category, tag, search, and contact pages inherit the masthead/footer/cards but did not receive the same dedicated redesign pass.
- The admin shell, dashboard, Articles workspace, settings switches, settings simplification, Media gallery, Categories/Tags/Videos cards, Users/Pages cards, Forms/Form Submissions/Redirects cards, Search Index cards with the reindex action, Homepage/Breaking News/Header/Footer forms, article editor polish, and final acceptance audit are done. Remaining work is launch/deployment verification, not admin UI scope.
- The article editor currently keeps Payload's existing Lexical tools and layout refinements. Additional writing tools (for example tables or text colors) need matching public-renderer support before they can be exposed safely.
- Browser/E2E visual regression (Playwright) is still not configured; current checks are Chrome/CDP screenshots and layout metrics.
- A screen-reader keyboard pass on the mobile menu, ticker, share copy status, video facade, and author links is still recommended before launch.
- Rich-result validation for `ProfilePage`/`Person` and video behavior should be repeated on the final deployment.
- The custom live SEO preview/checklist client panel remains deferred; auto-filled SEO fields plus the documented server audit/Preview fallback are active. The owner-requested meta keywords tag is ignored by major search engines, and structured/OG/news keywords still use managed tags.

## 5. Relevant files

- `backend/src/components/NewsTicker.tsx`, `NewsTickerBar.tsx`, `SiteHeader.tsx`, `MobileMenu.tsx`, `SiteFooter.tsx`, `SocialLinks.tsx`, `SocialIcon.tsx`, `icons.tsx`
- `backend/src/components/admin/` (`AdminBranding.tsx`, `AdminNav.tsx`, `AdminNavClient.tsx`, `AdminHome.tsx`, `AdminRowLabels.tsx`, `MediaGallery.tsx`, `TaxonomyGallery.tsx`, `VideoGallery.tsx`, `UserGallery.tsx`, `PageGallery.tsx`, `RecordGallery.tsx`, `ArticleEditorStats.tsx`, `brand.ts`, `site-brand.server.ts`, `README.md`), `backend/src/components/RichText.tsx`, `backend/src/app/(frontend)/globals.css`, `backend/src/proxy.ts` (author admin-route guard), `backend/src/lib/admin-metadata.ts`, `backend/src/lib/admin-metadata-pure.ts`, `backend/public/admin-icons/`, `backend/src/app/(payload)/admin-theme.css`, `backend/src/payload.config.ts`
- `backend/src/components/AuthorAvatar.tsx`, `AuthorCard.tsx`, `AuthorsSection.tsx`
- `backend/src/components/LeadStory.tsx`, `StoryList.tsx`, `SectionHeader.tsx`, `MediaImage.tsx`, `ArticleCard.tsx`, `ArticleMeta.tsx`
- `backend/src/components/VideoBadge.tsx`, `VideoPlayer.tsx`, `DirectVideoPlayer.tsx`, `VideoFacade.tsx`, `ArticleVideo.tsx`, `InlineVideo.tsx`
- `backend/src/lib/authors.ts`, `lib/urls.ts` (`authorPath`, `authorPagePath`), `lib/video.ts`, `lib/format.ts` (`formatClockTime`, `formatArticleCount`), `lib/social.ts`
- `backend/src/app/(frontend)/page.tsx`, `article/[id]/[[...slug]]/page.tsx`, `authors/page.tsx`, `author/[id]/[[...slug]]/page.tsx`, `globals.css`
- `backend/src/collections/Users.ts`, `collections/Articles.ts`, `hooks/users.ts`, `hooks/articles.ts`, `plugins/index.ts`, migrations for author profiles + article video + flat card default + SEO keywords
- `backend/src/features/article-video/videoEmbedBlock.ts`, `backend/src/lib/seo/autoMeta.ts`, `lib/seo/keywords.ts`, `lib/seo/metadata.ts`, `lib/seo/effective.ts`, `lib/seo/schema.ts`, `lib/breadcrumbs.ts`, `sitemap.xml/route.ts`
- `backend/src/payload.config.ts` (editor features), `backend/src/components/RichText.tsx` (video block rendering), `backend/src/app/(payload)/admin-theme.css` (editor overflow clip)
- Docs 00, 01, 04, 05, 06, 07, 09, 10, 11, 14, 15, 16, 17, 18, 20, 21, 22, 23, ADR-0007 and ADR-0009 updated alongside this work.
