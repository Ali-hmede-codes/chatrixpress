# ADR-0021: Simplify admin settings with advanced collapsible groups

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decision owners:** Owner / builder
- **Related docs:** [`00-project-brief.md`](../00-project-brief.md), [`05-permissions.md`](../05-permissions.md), [`17-checklists.md`](../17-checklists.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0020`](0020-custom-admin-shell-and-author-article-workspace.md)

## Context

The owner said the admin was hard to use and asked for simpler settings with fewer options. The settings forms had grown while preserving older configuration features: feature flags had ten toggles, design settings exposed all six controls, site settings exposed identity/SEO/organization fields, and the homepage showed the full trending configuration alongside the main section controls.

The owner also asked for the redesign to proceed tab by tab. Settings should become easier to scan without deleting existing features or changing stored data.

## Decision

1. Keep every existing setting, its name, and its stored path. Do not add new settings or remove features in this phase.
2. Group rarely used fields into named, initially collapsed Payload `collapsible` fields:
   - **Feature flags:** keep search, contact form, tags, breaking news, and trending visible; put tag pages, trending page, related articles, share buttons, and reading time under **إعدادات إضافية**.
   - **Design settings:** keep the preset and primary/secondary colors visible; put font pairing, density, header style, and card style under **خيارات إضافية**.
   - **Site settings:** keep site name, description, logo, and default OG image visible; put organization name/sameAs, contact email, and the three policy URLs under **بيانات المؤسسة والسياسات**.
   - **Homepage:** keep the breaking toggle, top layout, and section list visible; put the trending section and its manual pins under **الرائج الآن**.
3. Use `admin.initCollapsed: true` so the advanced groups start closed. Payload still renders their fields in the form for validation and saving; admin preferences may remember an editor's expanded state.
4. Add shared collapsible styling to the admin theme: rounded bordered card, light header row, clear label, hover/focus background, and consistent spacing with the new dashboard/nav/settings design.
5. No database migration is expected because collapsible fields are presentation wrappers and do not change child field paths. Confirm this with the migration generator and test round-trip saves. If a path ever changes, stop and create a proper migration instead.

## Consequences

### Positive

- Each settings page opens with only the most-used controls visible; advanced configuration is one click away.
- Existing functionality and API/data compatibility remain unchanged.
- The same field switches and card styling still apply inside advanced groups.
- The implementation is configuration-only and reversible without a data migration.

### Negative / risks

- Advanced settings require an extra click, and editors may need to know where a hidden option lives; each collapsible has a clear label and short description.
- Component/collapsible path changes can affect saved UI preferences (not content); no content paths change.
- Other content-heavy tabs (Header, Footer, sections) and list/edit views are not redesigned by this ADR.

## Verification

- Type conversion/generation and typecheck pass.
- Unit tests: 207 passed; integration tests: 34 passed.
- API round-trip checks for feature flags, design settings, and site settings returned 200 and retained all fields.
- Migration generation reported **No schema changes detected**.
- Chrome/CDP at 1600px: feature flags show five primary switch cards plus a closed advanced group; design/site/homepage advanced fields are hidden until expanded; no horizontal overflow.
- Production build passed; process restarted on port 3000.

Screenshots: [`admin-2026-12-22-settings/feature-flags.png`](../assets/admin-2026-12-22-settings/feature-flags.png), [`design-settings.png`](../assets/admin-2026-12-22-settings/design-settings.png), [`site-settings.png`](../assets/admin-2026-12-22-settings/site-settings.png), [`homepage.png`](../assets/admin-2026-12-22-settings/homepage.png).
