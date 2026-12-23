# ADR-0029: Flexible header logo and aspect ratios

- **Status:** Accepted
- **Date:** 2026-12-23
- **Decision owners:** Owner / builder
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md)

## Context

The owner asked for the header to be able to show only its logo (without the site-name text), and for logos of different shapes to work. The previous header forced every logo into a fixed 2.75rem square with `object-fit: cover`, which cropped non-square logos.

## Decision

- Add two fields to the `header` global:
  - `showSiteName` checkbox, default `true`: when turned off and a logo exists, render only the logo. When no logo exists, the site name is still rendered as a safe fallback.
  - `logoAspectRatio` select, default `original`: `original` uses the uploaded media's width/height for the frame; `1:1`, `4:3`, and `16:9` select common frame ratios.
- The header logo frame derives its aspect ratio from the chosen option and a fixed responsive height (2.75rem desktop, 2.35rem mobile; max widths 11rem / 9rem). The image is rendered with `object-fit: contain` and fills the frame, so the complete logo is visible without cropping or distortion in every option, including wide/tall logos.
- `MediaImage` gains an optional `fit` prop (`cover` or `contain`); existing callers that use `cover` are unchanged. The header uses `contain`.
- Add migration `20261223_133519_add_header_logo_display` for the two nullable/defaulted columns and enum. No content migration is required.
- `Header` remains admin-only for update (existing permissions unchanged). Saving still purges everything.

## Consequences

- Existing headers default to `showSiteName: true` and `logoAspectRatio: original`, so an existing non-square logo stops being cropped and the site name stays visible until the owner turns it off.
- The logo width can now grow up to the configured max width; responsive checks at 1600px and 390px confirm no horizontal overflow.
- Unit tests cover option normalization and ratio/fallback helpers. Integration/live checks cover persisted fields, logo-only rendering, all four ratios (bounding-box ratios + `contain`), no-logo fallback, and admin labels.
