# ADR-0023: Readable admin array editors with Arabic row labels and collapsed defaults

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decision owners:** Owner / builder
- **Related docs:** [`17-checklists.md`](../17-checklists.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0020`](0020-custom-admin-shell-and-author-article-workspace.md), [`ADR-0021`](0021-admin-settings-simplification.md), [`ADR-0022`](0022-admin-list-enhancements-and-media-gallery.md)

## Context

The owner asked for the admin to be redesigned tab by tab into a simpler, easier UI. After the shell, settings, and list tabs, the four content globals — Homepage, Breaking News, Header, and Footer — still had very long forms:

- Payload's default array labels showed generic English-style names such as `Section 01`, so editors could not tell what a collapsed row contained.
- Header navigation rows and homepage section rows opened expanded by default, producing multi-screen forms for existing content.
- Field descriptions were paragraphs rather than short guidance.
- Footer copyright and social-link settings were interleaved with the primary columns.

These forms are content-management screens, not advanced developer settings. They should be scannable first and editable on demand.

## Decision

1. Use custom client `RowLabel` components from a shared `AdminRowLabels.tsx` module:
   - Header navigation and Footer links show the visible label.
   - Footer columns show the column title.
   - Footer social links show the platform (فيسبوك، X، تيليجرام…), URL, or a numbered fallback.
   - Breaking-news rows show the headline, truncated visually with a tooltip.
   - Homepage sections show the category title plus the short design name, e.g. `أخبار · تصميم 2`. Category titles come from the inline relationship object when available, otherwise from a cached public `/api/categories` lookup, with `قسم 01` as the fallback.
2. Add Arabic array `labels` (`قسم/أقسام`, `رابط/روابط`, `عمود/أعمدة`, `خبر عاجل/أخبار عاجلة`) so fallback row names and add/remove controls are Arabic.
3. Set `admin.initCollapsed: true` on the multi-row arrays — Header navigation, Footer columns, Breaking headlines, and Homepage sections — so a new page load is compact. Payload preferences still override the default when a user has explicitly expanded a row; the existing **طيّ الكل / إظهار الكل** controls remain.
4. Move Footer copyright and social links into an initially collapsed **معلومات إضافية** collapsible after the primary columns. Keep their original field names and paths.
5. Shorten the Homepage, sections, Breaking News, quick-news, and homepage-trending admin descriptions to short, action-oriented hints. Keep validation messages and required/public behavior unchanged.
6. No database migration, field path change, access change, or content change is part of this decision. The local admin's stale row-expansion preference on Header/Breaking News was cleared once so the new defaults could be verified for the existing account; fresh accounts use the defaults automatically.

## Consequences

### Positive

- Homepage sections and Header navigation are readable at a glance; editors can identify a row before expanding it.
- The four content-global pages are dramatically shorter initially and still expose every option.
- Custom row labels make it clear which row is being edited, especially when several sections or links are present.
- Footer retains simpler primary columns while optional information remains one click away.

### Negative / risks

- New rows start collapsed; editors use the row chevron or **إظهار الكل** to open them. This is intentional to reduce initial density.
- Existing saved row-expansion preferences override `initCollapsed`; a user may need **طيّ الكل** once after an upgrade.
- Homepage section labels depend on a small cached client fetch for category names when the relationship is only an ID; the fallback keeps the UI usable if the fetch fails.
- Custom row labels must be updated if new array collections or label fields are added.

## Verification

- Chrome/CDP at 1600px: Homepage shows section labels `أخبار · تصميم 2`, `اقتصاد · تصميم 1`, `رياضة · تصميم 3`, `تكنولوجيا · تصميم 5`, `ثقافة · تصميم 6` with rows collapsed; Header shows `الرئيسية`, `أخبار`, …; Footer shows column and social labels plus a closed **معلومات إضافية** group; Breaking News shows two headline labels.
- Homepage, Header, and Footer checked at 390px with `scrollWidth === innerWidth === 390`; screenshots saved.
- Typecheck/build pass; 207 unit tests and 34 integration tests pass; no field paths or schema changed.
- Screenshots: [`admin-2026-12-22-content-globals/homepage.png`](../assets/admin-2026-12-22-content-globals/homepage.png), [`header.png`](../assets/admin-2026-12-22-content-globals/header.png), [`footer.png`](../assets/admin-2026-12-22-content-globals/footer.png), [`breaking-news.png`](../assets/admin-2026-12-22-content-globals/breaking-news.png), [`homepage-mobile.png`](../assets/admin-2026-12-22-content-globals/homepage-mobile.png), [`footer-mobile.png`](../assets/admin-2026-12-22-content-globals/footer-mobile.png), [`header-mobile.png`](../assets/admin-2026-12-22-content-globals/header-mobile.png).
