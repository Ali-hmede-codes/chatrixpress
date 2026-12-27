# ADR-0008: Curated design presets and editorial trending (no view/like tracking)

- **Status:** Accepted
- **Date:** 18 Dec 2026
- **Decision owners:** Build team (owner request)
- **Supersedes / superseded by:** amended by ADR-0017 (optional custom primary/secondary brand colors) and ADR-0034 (automatic trending without reader tracking)
- **Related docs:** [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`04-data-model.md`](../04-data-model.md), [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`09-caching-and-performance.md`](../09-caching-and-performance.md)

## Context

The owner asked for:
- a system to change the website design without rebuilding it;
- tools that help create articles and manage "trending" content;
- explicitly **no view counters, likes, reactions, or similar engagement features**.

Open-ended theme editors or WordPress-style page builders can break RTL, accessibility contrast, performance budgets, and CSP. View/like tracking would add counters/scripts, privacy obligations, write-heavy requests that break harmless anonymous caching, and fake-looking "trending" for a new site with little traffic. Trending must therefore be editorial.

## Decision

### Design presets
1. Add a `design-settings` global (public read, admin-only update) with **curated** choices, not arbitrary CSS/HTML:
   - `preset`: `classic` (default), `modern`, `bold` — each defines a full accessible token set (primary, accent, background, surface, text, muted, border, radius, type scale);
   - `fontPairing`: `sans` (default; Noto Sans Arabic only) or `kufiHeadings` (headings in Noto Kufi Arabic, body in Noto Sans Arabic);
   - `density`: `comfortable` (default) or `compact`;
   - `headerStyle`: `standard` (default) or `centered`;
   - `cardStyle`: `bordered` (default), `elevated`, or `flat`.
2. Tokens live in code (`src/design/presets.ts`) and are exposed as CSS variables on the root layout (`<html>` or a wrapper) plus `data-*` attributes for header/card/density variants. Tailwind utilities consume the variables. Components do not branch on preset names.
3. Adding a preset requires one preset entry + contrast/unit tests + docs update; no component edits. Arbitrary CSS, font uploads, and script injection from admin are rejected; two optional, contrast-validated brand-color overrides (primary/secondary) are added by ADR-0017.
4. Fonts stay self-hosted (Fontsource). `@fontsource-variable/noto-kufi-arabic` (5.3.1, OFL-1.1, checked 18 Dec 2026) is added only when `kufiHeadings` ships; verify at build.
5. Changing `design-settings` triggers `purgeEverything()` (HTML changes across the site), logs purge failures without blocking save. Design changes do not touch sitemaps/schema.
6. No public dark mode in v1; admin uses Payload's theme. Presets must pass WCAG contrast checks and RTL/320 px review.

### Editorial trending and toolkit
7. **No view, like, reaction, share-count, rating, or reading-history tracking.** No counters, no tracking scripts, no `interactionStatistic` in JSON-LD, no third-party analytics at launch. Share buttons are plain outbound links/copy only.
8. **Trending is editorial:**
   - article fields `trending` (checkbox, admin-only update) and `trendingUntil` (optional date, admin-only update). Active = published AND `trending = true` AND `now <= (trendingUntil ?? publishedAt + 48h)`;
   - homepage global: `showTrending` (default true), `trendingStories` (manual pinned list, max 5, published-only, filtered at render);
   - homepage trending list = pinned published manuals in order, then active flagged articles newest first, filled to max 5; if none, fallback latest published (excluding duplicates); skip section if flag off or no content;
   - `/trending` public page (feature flag `trendingPage`, requires `trending`) lists pinned + active flagged articles, 10 per page, canonical `/trending`, sitemap only when flag on and at least one active/pinned item exists;
   - expiry happens by query/time; changes to flags/fields purge `/` and `/trending`; TTL bounds expiry transitions to 300 seconds.
9. **Editorial toolkit (admin):**
   - `articleType` select: `news` (default, NewsArticle), `analysis` (AnalysisNewsArticle), `opinion` (OpinionNewsArticle), `interview` (NewsArticle); displayed as a small label/badge where useful; schema mapping verified in Rich Results Test, fallback all to NewsArticle if a subtype is rejected;
   - pre-publish SEO/editorial checklist panel (warnings non-blocking; required fields still enforced by validation);
   - effective SEO preview in admin (title/description/URL/OG/schema summary);
   - "duplicate as draft" admin action (Should item; author may duplicate own article, admin any; new draft resets publish/featured/breaking/trending fields and meta overrides; keeps body/cover/category/tags/type);
   - preview, revisions, scheduled publish, related articles, tags, and search already cover the rest.

## Consequences

### Positive

- Owner can change visual style and homepage focus from admin in seconds, within safe accessible bounds.
- No analytics/counter infrastructure, no cache-bypassing write traffic, no privacy burden, no fake engagement numbers.
- Trending is transparent and editor-controlled, suitable for a new site without traffic history.
- Editorial workflow is richer without adding services or dependencies.

### Negative / risks

- Design freedom is bounded to curated presets plus the validated primary/secondary overrides in ADR-0017; other custom colors require a code change + tests (intentional).
- Editorial trending depends on editors flagging/pinning articles; no automatic traffic-based trending.
- `/trending` and `trendingUntil` expiry need render-time `now` filtering and purge on editorial changes; edge TTL covers natural expiry.
- CSS variables injected from admin settings must be tested with CSP (style attribute vs hashed/nonce style); verify at build.
- Duplicate-as-draft and SEO preview custom admin components need Payload 3 custom-component verification; if blocked, fallback to simpler admin descriptions/checks.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Free-form theme/page builder with custom CSS | Breaks RTL, contrast, performance, and CSP; high maintenance. |
| View/like counters for trending | Explicitly declined by owner; adds write traffic/privacy/caching complexity. |
| Third-party analytics-driven trending | External script, privacy/cookie/consent, cost, cache personalization; out of scope. |
| Hard-coded design with code edits only | Owner asked for an admin-changeable design system. |

## Verification required at build

- Preset contrast tests (body text >= 4.5:1, large text >= 3:1, UI boundaries >= 3:1), RTL visual check at 320 px for each preset/header/card/density combination actually documented.
- CSP test with injected CSS variables (no violations in report-only test); verify no `unsafe-inline` style requirement beyond what CSP allows.
- Trending helper tests: active window, default 48h, expiry, pinned order, duplicates, unpublished filtered, section limit 5, empty fallback, page pagination.
- Confirm no view/like/counter code, no `interactionStatistic`, no third-party requests on public pages.
- `articleType` schema subtypes validate in Rich Results Test; fallback documented if not.
- Design/flags saves trigger purge-everything spy; failures do not block save.
