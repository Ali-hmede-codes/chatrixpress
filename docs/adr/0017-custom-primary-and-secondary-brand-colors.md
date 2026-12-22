# ADR-0017: Optional custom primary and secondary brand colors

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amends ADR-0008 (color customization restriction)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0008`](0008-curated-design-and-editorial-trending.md)

## Context

The original design-settings contract exposed only curated presets and explicitly rejected arbitrary colors. The owner asked to make the secondary color selectable and custom, and to fix the site colors without opening arbitrary CSS/HTML editing. The site's primary and accent (secondary) colors are the two brand colors used across links, buttons, active category chips, breaking badges and highlights.

## Decision

1. Add optional `primaryColor` and `secondaryColor` text fields to `design-settings`. Empty values mean "use the selected preset". The fields render as a native color picker plus a `#RRGGBB` hex input, with a reset button to return to the preset.
2. `primaryColor` overrides `--color-primary`; `secondaryColor` overrides `--color-accent` (the secondary accent used by active section chips, breaking badges and highlights). All other palette tokens remain controlled by the selected preset.
3. Validate custom colors as six-digit hex values (`#RRGGBB`, case-insensitive) and require at least 4.5:1 contrast against both the selected preset's background and surface. Inaccessible or malformed values are rejected by admin validation and ignored at runtime, falling back to the preset color.
4. Keep the existing no-CSS/no-HTML/no-font-upload restriction. Only the two brand-color tokens are customizable.
5. Add migration `20261220_182044_add_section_subcategories_and_custom_colors` for the two nullable text columns.

## Consequences

### Positive

- The owner can pick a custom brand primary/secondary color without editing code or raw CSS.
- Presets remain useful defaults; clearing a custom color returns to the preset.
- Hex normalization and contrast validation prevent obviously unreadable custom colors.
- The same tokens flow to header, buttons, active chips and other highlighted UI automatically.

### Negative / risks

- The contrast check is a guardrail against the preset's light background/surface, not a full theme contrast audit for every custom combination; both custom colors must still work together visually.
- A custom color can become invalid if a future preset changes its background luminance; runtime falls back to the preset in that case.
- The admin color field is a custom Payload component; keep its import-map entry and admin-theme CSS in sync when moving files.

## Verification required

- Unit tests for hex normalization, CSS-variable override, contrast rejection and preset fallback.
- Chrome/CDP: the two color controls render on the design-settings page; saving valid colors persists and changes the root CSS variables; invalid colors are rejected; previous values are restored after the test.
- Migration applies cleanly with all prior migrations on a fresh database.
- Typecheck, unit tests, integration tests and production build pass.

## Rollback / exit plan

Clear both color fields to return to preset colors. If the fields are removed later, drop the two columns in a reviewed migration; no content data depends on them.
