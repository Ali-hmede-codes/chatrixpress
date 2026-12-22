# ADR-0020: Custom admin shell with an article-only author workspace

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decision owners:** Owner / builder
- **Related docs:** [`05-permissions.md`](../05-permissions.md), [`17-checklists.md`](../17-checklists.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0021`](0021-admin-settings-simplification.md), [`ADR-0022`](0022-admin-list-enhancements-and-media-gallery.md)

## Context

The owner asked to replace the default Payload admin experience with a custom,
easy, responsive interface while keeping the existing admin tabs. The work is to
be delivered one tab at a time. The first-round requirements were:

- a custom navigation and home screen;
- an article editor that is simpler to use while retaining the writing tools;
- iPhone-style switches for settings and fewer, clearer settings;
- a strict author workspace where authors can create and edit their own articles
  but do not see other admin sections.

The existing data model, Payload authentication, collection/global access rules,
draft-only author guard, and editorial workflows must remain intact.

## Decision

1. Keep Payload as the data/auth/forms engine and replace the default admin
   navigation and dashboard with custom components registered through
   `admin.components`:
   - `AdminNav.tsx` + `AdminNavClient.tsx` render a grouped, icon-led sidebar
     with all existing admin tabs for admins, a new-article action, site link,
     user/logout block, active states, and a full-screen mobile drawer.
   - `AdminHome.tsx` renders a custom dashboard with live content counts, the
     latest five articles, and four editorial shortcuts.
2. Author admin workspace:
   - Authors see only **المقالات** in the custom navigation and are redirected
     from `/admin` to `/admin/collections/articles`.
   - A verified-token route guard in `src/proxy.ts` redirects author sessions
     from other admin content routes (for example media, categories, tags,
     settings) to the Articles workspace. Login/logout and the account page stay
     available.
   - `Media`, `Videos`, `Categories`, and `Tags` are hidden from author
     navigation with `hiddenFromAuthors`; they remain available through the API
     where the article form needs them (inline media/video upload, category
     select, hashtag resolution/create). The API permission matrix remains the
     security boundary and is unchanged.
3. Article editor and settings presentation:
   - Keep the existing Payload article tabs and field semantics. Style the tab
     strip as a compact segmented control and enlarge the title field; keep all
     existing Lexical tools and the fixed toolbar.
   - Render field checkboxes as iOS-style switches and full-width card rows in
     the admin theme. This covers feature flags, homepage booleans, and article
     flags without changing stored data.
   - Simplify settings progressively, one tab at a time, in later rounds; this
     round adds the switch/card presentation and the grouped navigation.
4. Apply the redesign iteratively by tab rather than replacing Payload document
   views wholesale. Per-tab custom views can replace Payload's built-in views
   later without changing the data model or access rules.

## Consequences

### Positive

- Admins get a simpler, clearly grouped navigation and a purpose-built home
  screen instead of the default Payload dashboard.
- Authors get a focused Articles workspace; other admin sections are hidden from
  navigation and direct admin URLs redirect away while article APIs remain
  available for cover images, videos, categories, and hashtags.
- Boolean settings are easier to scan and operate on touch screens.
- The existing editor tools, access rules, publishing guard, and data are
  preserved.

### Negative / risks

- The proxy route guard is an additional layer that must stay aligned with the
  Payload admin routes and cookie name (`chatrixpress-token`).
- Authors can no longer browse or manage the media/tag/video libraries outside
  the article form; this is intentional for the requested simple workspace.
- Some Payload views remain default underneath the custom shell until each tab
  is redesigned; the work is explicitly staged.
- A custom navigation must be updated when new collections/globals are added.

## Verification

- Integration test asserts admins see the custom dashboard/navigation; authors
  are redirected from `/admin` and from media/feature-flag admin URLs to the
  Articles list, while the Articles list and create page remain accessible.
- Existing collection/global API permission integration tests continue to pass.
- Typecheck, 207 unit tests, 34 integration tests, and production build pass.
- Chrome/CDP checks confirm the custom nav at 1600/1440/390 widths, the mobile
  drawer with close control, the iPhone switches, and the article tab styling.

Screenshots: [`admin-2026-12-22-custom-shell/dashboard-desktop.png`](../assets/admin-2026-12-22-custom-shell/dashboard-desktop.png), [`feature-flags-switches.png`](../assets/admin-2026-12-22-custom-shell/feature-flags-switches.png), [`article-create.png`](../assets/admin-2026-12-22-custom-shell/article-create.png), [`articles-mobile-nav.png`](../assets/admin-2026-12-22-custom-shell/articles-mobile-nav.png).
