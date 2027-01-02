# 22 - Design presets and editorial tools

**Status:** Decided by [ADR-0008](adr/0008-curated-design-and-editorial-trending.md).
**Goal:** the owner can change the look and homepage focus safely from admin, and editors get practical tools for writing and promoting articles, without view counters, likes, or third-party tracking.
**Verify at build:** Payload custom admin components/actions in 3.97, CSS variable injection with CSP, `articleType` schema subtypes in Rich Results Test, `@fontsource-variable/noto-kufi-arabic` availability/build size.
**Related:** [`04-data-model.md`](04-data-model.md), [`06-frontend-blueprint.md`](06-frontend-blueprint.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), [`09-caching-and-performance.md`](09-caching-and-performance.md).

## 1. Design settings (admin-controlled theme)

Global `design-settings` (public read, admin-only update; Arabic labels). No drafts; save hook calls `purgeEverything()` and logs failures without failing the save. The settings are not secrets; server components read them through a memoized helper (`overrideAccess: false`).

### Fields

| Field | Type | Default | Options (Arabic labels) |
| --- | --- | --- | --- |
| `preset` | select | `classic` | `classic` كلاسيكي, `modern` عصري, `bold` جريء |
| `primaryColor` | text, optional | empty (use preset) | custom `#RRGGBB` with a native color picker; overrides `--color-primary` |
| `secondaryColor` | text, optional | empty (use preset) | custom `#RRGGBB` with a native color picker; overrides `--color-accent` (secondary accent) |
| `fontPairing` | select | `sans` | `sans` خط واحد (Noto Sans Arabic), `kufiHeadings` عناوين كوفية (Noto Kufi Arabic + Noto Sans Arabic) |
| `density` | select | `comfortable` | `comfortable` مريح, `compact` مضغوط |
| `headerStyle` | select | `standard` | `standard` قياسي, `centered` موسّط |
| `cardStyle` | select | `flat` | `bordered` بإطار, `elevated` بظل, `flat` مسطّح |

The owner can pick custom primary and secondary colors (optional `#RRGGBB` overrides with a native color picker and hex field). Raw CSS, HTML, font uploads, or scripts are still not allowed. No public dark mode; the admin uses the separate light ChatrixPress theme documented in [`24-frontend-editorial-redesign.md`](24-frontend-editorial-redesign.md).

### Curated presets (initial token values; tune with contrast tests)

| Token | Classic (default) | Modern | Bold |
| --- | --- | --- | --- |
| `--color-primary` | `#1F4E5F` | `#0E4FBF` | `#111827` |
| `--color-accent` | `#B42318` | `#B93815` | `#D92D20` |
| `--color-bg` | `#FAFAF8` | `#FFFFFF` | `#FFFDF8` |
| `--color-surface` | `#FFFFFF` | `#F7F8FA` | `#FFFFFF` |
| `--color-text` | `#14181C` | `#111827` | `#111111` |
| `--color-muted` | `#5B6470` | `#4B5563` | `#525252` |
| `--color-border` | `#E3E6EA` | `#E5E7EB` | `#E7E0D5` |
| `--radius` | `0.375rem` | `0.75rem` | `0.25rem` |
| Character | Calm newspaper, compact headings | Clean, rounded cards, blue links | Strong black headlines, warm paper, red accent |

- Presets must pass automated contrast checks: body text on bg/surface ≥ 4.5:1, large text ≥ 3:1, primary button text on primary ≥ 4.5:1, accent/white (breaking badge) ≥ 4.5:1 or use white text on accent; borders/inputs ≥ 3:1 where needed. Adjust values with tests, record final tokens.
- Custom primary/secondary colors are validated as `#RRGGBB` and must meet 4.5:1 contrast against the selected preset's background and surface (the same requirement as presets); invalid or low-contrast values are rejected in admin and ignored at runtime in favor of the preset color. The secondary override maps to the existing accent token used by active section chips, breaking badges and highlight accents.
- Accent is for breaking badges/highlights only; do not use color alone to convey status (add text/label or icon).
- Density: CSS variables for section spacing, card padding, line-height (`comfortable` uses the current body line-height 1.75-1.9; `compact` tightens spacing but never below readable line-height ~1.6 for Arabic body).
- Header style: `standard` = logo/site name at start, nav inline, actions at end; `centered` = centered logo/site name row with nav below (still RTL logical, mobile Sheet unchanged).
- Header logo display: `header.logo` can be shown alone by disabling `header.showSiteName` (the site name remains the fallback when no logo exists). `header.logoAspectRatio` supports `original`, `1:1`, `4:3`, and `16:9`; the logo container uses that frame ratio, and the image uses `object-fit: contain` so the complete logo is visible without cropping or distortion (ADR-0029).
- Header automatic categories: top-level categories appear from the Categories collection (maximum 8, remainder in **المزيد**), with recursive parent/child dropdowns on desktop and nested accordions on mobile. Header `showCategories`/`categoriesPosition` control the category group and each category's `navOrder` controls its position; manual links that duplicate category paths are hidden while automatic categories are enabled (ADR-0025).
- Card style: CSS variables/surface treatment in `ArticleCard`; no per-preset component forks. `flat` is the default and now uses the borderless editorial treatment: no outer card box/border, 3:2 media with larger smooth corners, clamped titles/excerpts, and metadata anchored at the bottom. `bordered` and `elevated` remain available for boxed treatments.
- Admin panel: separate from the public design presets. It is fixed to light mode (`admin.theme: 'light'`) with its own small token set in `src/app/(payload)/admin-theme.css`, branded logo/icon, a plain default login form with only the site-name wordmark, a site-name nav brand, and a dashboard that starts with buttons for adding content. Its structure is described in [ADR-0041](adr/0041-easy-admin.md). Admin branding follows `site-settings.siteName`; the API tab is hidden on every collection/global. Change admin styling in those files, not in public preset tokens.

### Fonts

- `sans`: `@fontsource-variable/noto-sans-arabic` (5.3.1, OFL-1.1) for body/headings.
- `kufiHeadings`: add `@fontsource-variable/noto-kufi-arabic` (5.3.1, OFL-1.1, checked 18 Dec 2026) for headings and keep Noto Sans Arabic for body. Import its CSS only when needed (or always import with minimal weights if conditional CSS is awkward; measure bundle/CLS). No Google Fonts or external CDN; self-hosted, `font-display: swap`, preload only needed file(s). If the extra font hurts the performance budget, keep `sans` only and remove the option (update 03/06/22 and tests).

### How it is applied

1. `src/design/presets.ts` defines tokens and variant metadata; `src/design/registry.ts` lists presets. Components use CSS variables/Tailwind theme tokens (e.g., `bg-[var(--color-primary)]` through theme aliases), not hard-coded hex.
2. Root layout reads `getDesignSettings()` (memoized), writes CSS variables and `data-density`, `data-font-pairing`, `data-header-style`, `data-card-style` on `<html>` (inline style attribute or a tiny server stylesheet). Verify CSP: if `style-src` blocks inline attributes, use a nonce/hash or a generated CSS route; record the chosen method. No layout shift: variables are present in the first HTML response.
3. Header/card components read data attributes/CSS vars only; no client JS needed for theming. No cookies set for design.
4. Admin UI: a simple group with Arabic labels/help and a short note: "الحفظ يطبّق التصميم على كل الصفحات بعد مسح الكاش." Optional preview thumbnails/swatches are a Should item; plain labels work at launch.
5. Caching: public HTML is cached at Cloudflare; `design-settings` save calls `purgeEverything()`. Sitemaps/schema unaffected. If purge fails, 300s TTL bounds staleness.
6. Adding a preset: add token set + metadata in `presets.ts`, unit contrast tests, RTL/manual screenshot at 320/desktop, docs update; no component edits. Hard removal of design settings: remove global/migration and registry, fall back to the Classic tokens in code; purge everything.

## 2. Trending, manual and automatic (no views, no likes)

### 2.1 Article fields

| Field | Type | Default | Access | Notes |
| --- | --- | --- | --- | --- |
| `trending` | checkbox | false | admin-only update (authors cannot set) | Editorial "رائج الآن" flag. |
| `trendingUntil` | date | none | admin-only update | Optional expiry; if empty, active for 48h from `publishedAt`. Timezone-aware picker; stored UTC. |
| `articleType` | select | `news` | staff (authors can set on own articles) | `news` أخبار, `analysis` تحليل, `opinion` رأي, `interview` مقابلة; maps to schema type per doc 21. |

Add to `articles` fields with Arabic labels/help in the advanced tab (trending/type). `featured` and `breaking` remain admin-only update fields. Admin-only article fields are hidden from authors with an admin-only field visibility condition (ADR-0010).

### 2.2 Active trending helper

`src/features/trending/lib/trending.ts`:

```ts
isTrendingActive(article, now) =
  article._status === 'published' &&
  article.trending === true &&
  article.publishedAt <= now &&
  now <= (article.trendingUntil ?? addHours(article.publishedAt, 48))
```

- `homepage.trendingMode` (ADR-0034) decides how the list is filled, on the homepage and on `/trending`: `mixed` (default), `auto` or `manual`. `selectTrending()` returns two lists that never share an article:
  - `manual`: `homepage.trendingStories` in saved order (published and not in the future, max 5), then articles where `isTrendingActive`, sorted by end time and then `publishedAt`, both descending. Pinned articles do **not** need the `trending` flag. Empty in `auto` mode.
  - `automatic`: `rankAutomaticTrending()` on the newest 100 published articles. Score = freshness (halves every 24h) × (1 + breaking 0.5 + featured 0.35 + busy tag up to 0.6 + busy category up to 0.15). Up to 20 articles of the last 7 days; older ones only top up a list shorter than 13. Empty in `manual` mode.
- An article whose end time has passed (explicit `trendingUntil`, or 48h for a flagged article without one) is excluded from the automatic list too.
- Homepage: `selectHomepageTrending()` takes 5, manual first. Automatic picks already shown in the top block are used only when nothing else is left. No items, no section.
- `/trending`: both lists, 10 per page; if none, empty state and `noindex, follow`; if at least 1 item and flag on, indexable + sitemap entry.
- Loader: `src/features/trending/lib/server.ts` (`getTrendingLists`, `getTrendingItems`). Published-only via access with `overrideAccess: false`; the ranking query loads 8 fields at depth 0, then only the chosen articles are loaded in full.
- Time is injected (`now`) so tests freeze time. Timezone display uses `SITE_TIMEZONE`.
- Expiry needs no cron: queries filter by `now`; however cached home/trending HTML can show an expired item for up to the 300s TTL after expiry. That is acceptable; publish/flag changes purge immediately.

### 2.3 Homepage global additions

Add to `homepage`:

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `showTrending` | checkbox | true | Effective only if `trending` flag on and content exists. |
| `trendingMode` | select | `mixed` | `mixed` = يدوي ثم تلقائي, `auto` = تلقائي فقط, `manual` = يدوي فقط. Also applies to `/trending`. |
| `trendingStories` | relationship `articles`, hasMany, max 5 | none | Manual pinned list in display order; unpublished skipped. Hidden and ignored in `auto` mode, but kept. |

Home section order (updated from 06, owner revisions 19 Dec 2026): **animated top news bar** → **top layout** (`homepage.topLayout`; default `leadListCards` = main feature right + three "أخبار أخرى" rows left + four cards below, no visible heading; optional `classic` = main story right + transparent **"على مدار الساعة" ticker rail** left, no container background/border, plain red label on the left, then the **"أخبار أخرى"** secondary strip). In the new layout, **"على مدار الساعة"** is a transparent left rail beside the top block on desktop (above 1100px; it stacks below the top block on narrower screens), showing up to five ticker rows to match the top height; classic keeps its own left rail → **trending "رائج الآن"** → category sections → **"كتّاب المنصة"** author strip (up to 4 staff with published works, linked to `/authors` and author profiles). The animated bar is the single allowed auto-moving element: rounded frame, server-rendered CSS marquee moving left-to-right (owner-requested opposite direction), no visible pause button per owner, pause on hover/focus, `aria-hidden`/non-focusable duplicate track, and static scrollable fallback under `prefers-reduced-motion`. The ticker itself is static and text-first, with breaking markers and the newest breaking row highlighted; «عاجل» is a red pill everywhere and red is kept for breaking news ([ADR-0043](adr/0043-breaking-news-look.md)). Each bar has its own source select: `homepage.topBarSource` for the top bar and `homepage.tickerSource` for the rail; each accepts `both` (default: breaking rows + latest articles), `breakingOnly`, or `latestOnly`. Manual breaking items are newest-first and come from the instant-save **الأخبار العاجلة** page. Trending section layout (ADR-0034): open newspaper layout without a box: a large image with number, headline and excerpt below it for the first article, and four numbered rows with small images separated by thin rules, max 5; RTL order; side by side on desktop, two columns of rows under the first article on tablets, one column on phones; no auto-moving carousel; each item links to article; include "المزيد" link to `/trending` only when `trendingPage` flag is on. No engagement numbers.

### 2.4 Trending page `/trending`

- Wrapper route checks `trending` + `trendingPage` flags; otherwise 404.
- H1 and breadcrumb label: **رائج الآن** (use this Arabic label consistently). Visible breadcrumb الرئيسية > رائج الآن. Intro line: "أبرز الأخبار والموضوعات التي تستحق المتابعة الآن."
- Page 1 opens with the homepage feature block (ranks 1–5), then numbered rows with excerpts; 10 per page, pagination; empty state.
- Metadata: title `رائج الآن - {siteName}`, description auto; canonical `/trending`; `noindex, follow` when fewer than 1 item; indexable + sitemap when >=1 item; page N self-canonical.
- Schema: CollectionPage + ItemList + BreadcrumbList.
- Purge `/trending` on: article publish/unpublish/delete, changes to `trending`/`trendingUntil`/title/excerpt/cover/category/publishedAt on published articles, homepage changes (`showTrending`, `trendingMode`, `trendingStories`), flag changes (`purgeEverything`). Draft-only saves purge nothing. Expiry bounded by 300s TTL.
- Removal: disable `trendingPage` (keeps home section); hard remove per doc 19 (delete route wrapper, sitemap/schema provider, homepage/global fields if desired; article fields stay if `trending` stays).

### 2.5 Homepage section design layouts (19 Dec 2026 owner reference designs)

The owner supplied six section-design references. They are implemented as six **allowlisted, per-section display designs** (not a page builder and not arbitrary CSS), selected by the new `homepage.sections[].layout` field:

| Key | Admin label | Shape | Articles |
| --- | --- | --- | --- |
| `cards` | بطاقات (الافتراضي) | Existing adaptive card grid | Manual `limit` (2–8) |
| `featureListCards` | تصميم 1: خبر رئيسي + قائمة + بطاقات | Large feature + 3 side rows + 4 cards | Automatic 8 |
| `mixedMedia` | تصميم 2: واجهة مختلطة | 2 large overlay cards + 4 compact rows + 2 video cards | Automatic 8 |
| `pressPanels` | تصميم 3: صحافة + قسمان جانبيان | 3×2 press grid + two optional side category panels (2 cards each) | Automatic 6 main (+2 per side) |
| `videoMosaic` | تصميم 4: الفيديو | Large video feature + 2×2 tiles + chips from child categories | Automatic 5 |
| `documentary` | تصميم 5: وثائقيات | Large feature + 3 excerpt rows | Automatic 4 |
| `podcastCarousel` | تصميم 6: بودكاست | Chips + manual, no-autoplay cyclic 3D coverflow; active slide lit, side slides rotated/dimmed; square flank buttons | Automatic 5 |
| `storyCards` | قصة و4 بطاقات | Open story + 4 cards | Automatic 5 |
| `storySlider` | قصة وشريط | Open story + sliding row | Automatic 9 |
| `cardSlider` | شريط بطاقات | Sliding row | Automatic 8 |
| `specialFile` | ملف خاص | Title banner + open story + 4 cards | Automatic 5 |
| `opinion` | مقالات رأي | Open story with its writer + 3 stories with writer photos | Automatic 4 |
| `storyRows` | قصة على خلفية هادئة | Tinted band: open story + 3 small stories | Automatic 4 |
| `longReads` | قراءات طويلة | Dark band: open story + 4 tall pictures | Automatic 5 |
| `videoStage` | فيديو على خلفية داكنة | Dark band: open story + sliding row | Automatic 8 |
| `numberedList` | قائمة مرقّمة | 8 numbered rows in two columns | Automatic 8 |
| `newsGrid` | ثلاثة أعمدة | 3×3 cards with thin rules | Automatic 9 |

The last ten are described in [ADR-0042](adr/0042-open-story-section-designs.md). Every section can have its own title (`sections[].title`).

- Registry: `src/features/homepage-sections/layouts.ts`; renderer/components: `src/features/homepage-sections/components/`. `cards` stays the default and the renderer keeps the existing category grid behavior.
- New designs own their article count (`autoItems` in the registry): the server ignores the stored `limit` and fetches exactly that count, so the selected shape is complete. The admin `limit` field is shown only when `layout` is `cards` (2–8, clamped); for new designs it is hidden and its stored value is unused. Empty sections are skipped when the category has no published articles.
- Optional `sideCategoryOne` / `sideCategoryTwo` fields are shown only for `pressPanels`; when omitted, the first two child categories are used, and side panels with no published articles are omitted. Both selected side categories now render even if one matches the main category (previously the matching one was silently dropped, leaving only one panel).
- A section may target any category, including a child category. Its article query uses the selected category plus its descendants only (never the parent or sibling categories). The common `showSubcategories` checkbox (default on) controls child-category navigation chips. Every section design renders the shared chip row: main category active, then immediate child categories when enabled. If the selected category is itself a child with no children of its own, its sibling categories under the same parent are used as chips so a child-only section can still link to the other subcategories at that level. Designs without base chips show no row when there are no child/sibling categories to navigate to; `videoMosaic` and `podcastCarousel` always keep the main chip and show "كل الفيديوهات"/"كل البودكاست" when no child chips are visible. The earlier arbitrary latest-site filler for podcast slides was removed so sections no longer display unrelated categories.
- Play badges appear only for articles where `articleHasVideo()` is true: an article-level uploaded/URL video **or an inline `videoEmbed` block inside the Lexical content**. The badge is a non-interactive marker: it passes clicks through to the card image link, and the card/title opens the article normally, where the existing click-to-play video player handles playback. The cards still render without a play badge when no video exists.
- The podcast carousel and the sliding row (`CardSlider`) are the only client-side carousels. The podcast one has manual square previous/next buttons only, no autoplay, cyclic 3D coverflow, honours `prefers-reduced-motion`, and keeps article links keyboard-accessible. The active card is centered and lit (full opacity, white ring/shadow); the previous/next cards are rotated in 3D, desaturated and dim; hidden cards leave the tab order. Next moves the old center left and brings the right card to the center; the following card appears on the right; previous reverses this and the sequence wraps. It shows only the selected category and its descendants; when fewer than three posts exist, only the available slides render. All other designs are server-rendered.
- Colors/radii come from the existing design tokens (`--color-*`, `--radius`, `--section-gap`); no per-reference palette is hard-coded. The dark image scrims are neutral translucent overlays for text contrast.
- Schema is additive: `homepage_sections.layout` enum default `'cards'` plus two nullable category relationships and indexes, plus `show_subcategories` boolean default true in migration `20261220_182044_add_section_subcategories_and_custom_colors`. Existing rows backfill to `cards` and subcategory display on.
- Verification: unit tests in `tests/unit/homepage-sections.test.ts` cover the automatic counts and shared chip logic; `tests/unit/video-upload.test.ts` covers article-level and inline-block video detection; `tests/unit/presets.test.ts` covers custom color normalization, contrast validation and CSS-variable overrides. The HTTP test selects all six layouts with a stored `limit` of 2 (proving automatic counts) and a temporary video article, checks the play-indicator markup, and restores the original homepage/article. Chrome/CDP checks at 1440 and 390 (no horizontal overflow, podcast active slide centred, play indicators only on video articles, indicator click passes through to the article link, and no video/iframe/dialog loads on the homepage); Chrome also verified the subcategory chip toggle, a child-category-only section, the podcast parent+child chips, and admin color picker saving. Screenshots are in `docs/assets/frontend-2026-12-19-section-designs/`.

### 2.6 Homepage top design: main story + أخبار أخرى + cards (19 Dec 2026 owner reference)

The owner asked for the top of the homepage — the first big article and the "أخبار أخرى" area — to use the same reference composition as design 1.

- New required `homepage.topLayout` select, default `leadListCards`. Admin path: **الصفحة الرئيسية → تصميم أعلى الصفحة**.
- `leadListCards` (default): main story as the large feature on the right, up to three secondary rows on the left, then up to four cards below. The three side rows are top-aligned with a compact `0.65rem` gap instead of being spread to the feature height, and on desktop the feature card height is driven by the stacked side rows, so its bottom matches the 3 rows. Data is automatic: the newest published articles from all categories, de-duplicated, up to 8 articles; active breaking stories are skipped for the main/secondary slots so they are not repeated against the ticker highlight. It reuses the design-1 `OverlayCard`/`MediaRow`/`MediaCard` primitives and classes and has no visible heading, matching the supplied top reference. The main feature image gets `priority`. The old hero ticker rail and separate "أخبار أخرى" strip are replaced in this mode; the ticker returns as a left rail beside the top block on desktop (below 1100px it stacks below, max five rows).
- `classic`: preserves the prior hero + **"على مدار الساعة"** ticker rail + **"أخبار أخرى"** strip. The animated top breaking bar renders in both layouts.
- Schema: `top_layout` enum (`leadListCards`, `classic`) default `'leadListCards'`, added by migration `20261219_134729_add_homepage_top_layout` (the generated migration also drops `NOT NULL` from `homepage_sections.limit` to match the conditional count field). The old admin `mainStory` / `secondaryStories` fields and their stored selections were removed by migration `20261220_194827_remove_homepage_manual_top_stories`; the top lead now always uses newest published articles from any category.
- Verification: unit tests for normalization and automatic lead selection; the integration homepage suite asserts the manual fields are gone, switches to `classic`, checks the old rail/strip, then switches to `leadListCards`, checks the new top classes, and restores the original homepage. Chrome/CDP at 1440 and 390: three side rows, four bottom cards, main feature title, no horizontal overflow, no video/dialog loaded on the homepage. Screenshots: `docs/assets/frontend-2026-12-19-home-top/home-top-desktop.png` and `home-top-mobile.png`.

### 2.7 Manual breaking headlines (one source for bar + ticker, 19 Dec 2026 owner request)

The owner asked to bring back "على مدار الساعة", create breaking headlines without publishing an article, and then merge the two admin pages so the ticker uses the same breaking news.

- Single admin-only global under **المحتوى**: **الأخبار العاجلة** (`breaking-news`). Its `items` array has `headline` (required, max 220), optional `url` (site-relative `/...` or https), and a server-managed `addedAt` timestamp. The default array UI is hidden; the single **إدارة الأخبار العاجلة** block shows active rows newest-first with inline **تعديل** and **حذف** controls and an immediate-add form. The same rows appear in whichever bars have a source that includes breaking news, with the "عاجل" marker, without requiring an article page. Each manual row expires automatically 24 hours after `addedAt`: reads hide expired rows immediately and the scheduled `pruneExpiredBreakingNews` task removes them from stored data every 5 minutes. Article-based breaking markers keep their existing 24-hour `publishedAt` window.
- **Type and media (28 Dec 2026, [ADR-0035](adr/0035-normal-headlines-and-headline-media.md)):** the form has a **عاجل / خبر عادي** switch, the text, one **إضافة صورة أو فيديو** button with preview and upload progress, and the link. The text becomes the image's alt text or the video's title. The "على مدار الساعة" box shows a small picture beside the headline that opens the image or player; the top bar opens it when the headline has no other link. The webhook sends the type and the file ([`25-webhooks.md`](25-webhooks.md)).
- Manual breaking rows only show when the `breaking` feature flag is on and **الصفحة الرئيسية → تفعيل الأخبار العاجلة ووسم «عاجل» في الشريطين** is not off. The per-bar source controls decide whether they are followed by article-derived latest/breaking rows; an empty array leaves the article-driven behavior unchanged.
- The separate **على مدار الساعة** admin page/global (`news-ticker`) was removed so editors do not enter headlines twice. Links are optional; a row without a headline is skipped, and unsafe URL schemes are rejected on save and ignored on render. Quick rows appear server-rendered, require no new client JS, and the global triggers a homepage cache purge on save.
- Schema: added by migration `20261219_142213_add_quick_news_globals`; the old ticker page is retired and its empty `news_ticker` tables are dropped by migration `20261219_173441_merge_ticker_into_breaking_news`; per-row expiry timestamps are added by migration `20261220_190741_add_breaking_news_expiry`. Existing rows are backfilled from the global's `updatedAt` so stale headlines disappear immediately.
- Top bar: **الصفحة الرئيسية → شريط «آخر الأخبار» العلوي** controls its visibility (`topBarEnabled`) and source.
- Links in custom admin components use `Link` from `@payloadcms/ui`, not `next/link`: only that one shows the loading line of the admin.
- Look and behavior: **الصفحة الرئيسية → شريط «على مدار الساعة»** controls visibility, title, look, source, order, row count, highlight and time ([ADR-0032](adr/0032-configurable-around-the-clock-box.md)).
- Placement: in both top layouts the box sits to the left of the top stories on desktop (above 1100px, same height, inner scrolling) and stacks below them on narrower screens. The left column inside the new top block remains the 3 "أخبار أخرى" rows.
- Verification: unit tests cover quick-item normalization, newest-first ordering, 24-hour expiry/timestamp stamping, source mapping, admin-only add/edit/delete endpoint logic, and scheduled cleanup; the HTTP integration test saves linked/unlinked rows from the single `breaking-news` list, checks invalid-URL 400, adds an expired row and verifies it never reaches the homepage, confirms the removed ticker page is 404, and restores the global.

### 2.8 Automatic news brief (31 Dec 2026 owner request)

**موجز الأخبار** gathers «عاجل» headlines by itself and shows them in a homepage timeline that readers swipe ([ADR-0038](adr/0038-automatic-news-brief.md)). Admin path: **كل الإعدادات → موجز الأخبار**. It is off until an admin turns it on.

| Setting | Meaning |
| --- | --- |
| تفعيل موجز الأخبار | Off: the section is hidden and no brief is built or sent. On: the first brief is built at the next clock time |
| كلمات الموجز | Words or phrases, up to 50. A headline needs one of them. Empty means every «عاجل» headline |
| متى يُعدّ موجز جديد؟ | Every 1, 2, 3, 4 (default), 6, 8 or 12 hours, at fixed times counted from midnight in `SITE_TIMEZONE` |
| أكبر عدد أخبار في الموجز | 1 to 20, default 10. Newest first; the rest move to the next brief |
| مكان القسم | Top of the page, after the top stories (default), after trending, after a chosen category section, or after all sections |
| إرسال إلى الربط الخارجي | Sends each new brief to the webhooks ([`25-webhooks.md`](25-webhooks.md)) |

- **Saving the settings never builds or sends a brief.** New settings apply from the next clock time. A save in the few minutes between a clock time and its brief skips that brief, and its headlines move to the next one.
- **تحديث الموجز الآن** builds a brief at once from headlines not used before. If there are none, nothing changes and nothing is sent.
- **أخبار الموجز الحالي** lists the current headlines with **حذف من الموجز**. Editing or deleting a headline on the breaking news page does not change a brief that already has it.
- Up to four headlines fit on a desktop screen. With more, or on a phone, part of the next one shows and arrow buttons appear.
- Code: `backend/src/features/news-brief/`. `lib/match.ts` holds the word rules, `lib/schedule.ts` the clock times and `build.ts` the builder. The `buildNewsBrief` job runs every 5 minutes.
- Verification: `tests/unit/news-brief.test.ts` and `tests/int/news-brief.test.ts`.

### 2.9 Stories (1 Jan 2027 owner request)

**القصص** shows pictures with captions, or videos, like Instagram stories ([ADR-0039](adr/0039-stories.md)). Admin path: **القصص → إضافة**, for admins and authors.

| Field | Meaning |
| --- | --- |
| عنوان القصة | Short title under the circle and at the top of the story |
| الصور والفيديوهات | 1 to 10 slides. Each needs a picture or a video; the caption and link are optional. Portrait 1080×1920 fits best |
| إظهار القصة في الموقع | Off hides the story without deleting it. Turning it on again brings it back as new |
| مدة الظهور في الصفحة الرئيسية | 24 hours (default), 3 days, 7 days or always. Afterwards the story stays on `/stories` |
| صورة الدائرة | Optional. Empty means the first picture in the story |

- To hide only the homepage row, turn off its switch in **الصفحة الرئيسية**. To turn off the whole feature, use **مزايا الموقع → القصص**.
- An author's story is public at once, without review. Authors see and change only their own.
- In the viewer: tap the left side or swipe right for next, tap the right side or swipe left for previous, hold to pause, swipe down to close. Arrow keys and Esc work too.
- Code: `backend/src/features/stories/`. `lib/story.ts` holds the limits and homepage time, `lib/view.ts` the public shape, `components/StoryViewer.tsx` the viewer.
- Verification: `tests/unit/stories.test.ts` and `tests/int/stories.test.ts`.

## 3. Article type display

- `articleType` controls schema subtype (doc 21) and an optional small label/badge next to the category or title: `analysis` → "تحليل", `opinion` → "رأي", `interview` → "مقابلة"; `news` shows no badge (default). Badge is text, not color-only; RTL logical.
- Fallback if Rich Results Test rejects subtypes: all articles use `NewsArticle` schema; `articleType` remains an editorial label. Record in research log.
- No separate URL or archive per type in v1.

## 4. Editorial toolkit (admin)

### 4.1 Pre-publish checklist and effective SEO preview

- Implemented with `auditArticle()` + `getEffectiveSeo()` (doc 21 section 4) in a custom article edit panel/field in the SEO/main tab. Shows warnings/OK states; required-field errors remain Payload validation. Arabic labels, plain language, no blocking on warnings.
- **Current fallback (19 Dec 2026):** the custom article SEO preview/checklist panel is deferred. The SEO fields auto-fill on save (see 4.6), the server logs non-blocking `auditArticle` warnings on publish, field help descriptions remain, and the admin Preview button opens the shared effective-SEO draft page. The fallback must never block publishing a valid article. See [`23-implementation-review.md`](23-implementation-review.md).

### 4.2 Duplicate as draft (Should item; cuttable)

- **Implemented via Payload's built-in Duplicate action/endpoint.** `POST /api/articles/{id}/duplicate` (and Payload's admin Duplicate control) creates a new draft copy. The create hooks set `author`/`authorName` from the acting staff user and force `_status: 'draft'`; field `beforeDuplicate` hooks append " - نسخة" to the title, clear the slug so it is regenerated from that title, and clear `publishedAt`, `featured`, `breaking`, `trending`, `trendingUntil`, the legacy hidden `relatedArticles`, and the SEO `meta` overrides. Version history is not copied. Authors can duplicate only their own articles (server read access returns 403 for another author's article); admins can duplicate any readable article. The copy is a draft, so there is no public effect or purge.
- Tests: the HTTP integration suite covers the admin duplicate reset and author-other denial. The built-in control is shown by Payload where applicable; no custom "Duplicate as draft" admin action was added.

### 4.3 Reading time

- Helper `calculateReadingTime(lexical)` from plain text word count (e.g., 200 words/min, rounded up, min 1) and `formatReadingTime(n)` with Arabic pluralization tested. Display in article meta only when `readingTime` flag on: e.g., "قراءة في 3 دقائق". Computed at render, not stored. No view counts.

### 4.4 Share row

- Plain links to X, Facebook, Telegram, WhatsApp using the short article link `/{id}` + copy-link client button with accessible Arabic status; hidden when `shareButtons` flag off. No third-party share SDK/scripts, no share counts. Existing feature; now flagged.

### 4.5 Already-supported workflow

Preview, revisions, scheduled publish/unpublish, pending draft approval, automatic related articles, tags, search, automatic SEO preview. No newsletter, comments, reader accounts, analytics at launch.

### 4.6 Easier writing and automatic SEO metadata (19 Dec 2026 owner request)

- The article body uses a persistent formatting toolbar plus the `/` command menu: headings, bold/italic/underline, links, ordered/unordered/checklists, quotes, horizontal rules, media uploads, and the `videoEmbed` block.
- The article editor shows live word/character/reading-time stats and a taller desktop writing surface; the existing alignment and indentation choices render on the public article through stable lexical classes.
- Images can be inserted anywhere in the body through the insert/upload menu or `/` → «تحميل»; the cover-image field is an upload field with a direct dropzone/create-drawer and accepts a new upload. Media/video upload fields share the light dropzone treatment.
- The `videoEmbed` Lexical block accepts an uploaded `videos` document or the same validated YouTube/Vimeo/direct HTTPS URLs, plus optional title/caption, and renders inline with the click-to-play facade. Arbitrary HTML/iframe blocks are still disallowed.
- The article form is tabbed (content / advanced / SEO) so ordinary editors see only title, optional auto-filled excerpt, cover, body, category, hashtags, and optional uploaded video. Free-form hashtag entry uses a custom chip input with existing-tag suggestions and alias-aware reuse before creating a missing tag; related articles are fully automatic. See ADR-0010 and ADR-0025.
- On article save, `meta.title`, `meta.description`, `meta.keywords`, and `meta.image` are auto-filled from title, excerpt, tag titles and cover image. Fields stay in sync while untouched; manual edits are preserved; clearing a field returns it to automatic. The auto-filled `<meta name="keywords">` is an owner request (major engines ignore it). The separate custom pre-publish SEO panel remains deferred.
- Slugs, author/authorName, first-publish time, reading time, search sync, automatic related articles, the excerpt when left empty, and scheduled publishing remain automatic. SEO audit warnings stay non-blocking.

## 5. Explicitly not built (v1)

- No view counters, pageview tracking, like/reaction buttons, star ratings, share counts, reading history, or trending by traffic.
- No `interactionStatistic`, `aggregateRating`, or fake engagement data in JSON-LD.
- No third-party analytics scripts, ad pixels, chat widgets, or social embeds at launch (privacy and performance; feature playbook required to add later).
- No drag-and-drop page builder or arbitrary CSS/theme editor; presets + homepage controls are the bounded design system.

## 6. Design & editorial tests

### Unit

| Area | Cases |
| --- | --- |
| Presets/tokens | Every preset has all required tokens; contrast ratios pass thresholds; invalid preset/field falls back to default; no component hard-coded color test (grep/lint rule optional). |
| Reading time | Word count examples, min 1, Arabic plural forms for 1/2/3-10/11+, empty body, plain-text extraction ignores media. |
| Trending helper | Active window: flagged + published + within 48h default; `trendingUntil` future/past; empty until; unpublished/draft ignored; future publishedAt ignored; pinned order/dedupe/unpublished skipped; home fill max 5; fallback latest; `/trending` pagination/empty; timezone-independent UTC comparisons. |
| Type labels/schema map | articleType → class/badge/schema type mapping; fallback path. |
| Checklist/audit | Missing/short/long title, excerpt, tags, meta overrides, no headings, cover missing alt; warnings vs errors correct. |
| SEO autofill | Derived title/description/keywords/image; create fill; sync while untouched; custom values preserved; cleared and legacy blanks reset; keyword list parsing/dedupe. |

### Integration / E2E

- Admin updates `design-settings` → response 200, `purgeEverything` spy called; public HTML includes new token variables/data attributes; no FOUC; no console/CSP errors; author/anonymous update rejected 403.
- All 3 presets render home/article/category/tag/trending/pages in RTL at 320px/desktop without overflow; Playwright screenshots for review (not pixel snapshots).
- Trending: admin flags article + sets `trendingUntil`; home section + `/trending` show it; expiry test with frozen clock removes it; pinned order respected; unpublished pinned skipped; flag off 404/hidden; purge targets checked.
- Article type badge and schema subtype (if accepted); no `interactionStatistic`; page has no view/like/reaction elements or network requests to analytics.
- Admin checklist panel visible with warnings; publishing valid article still succeeds; duplicate-as-draft (if built) respects ownership, resets fields, creates draft only, no purge.
- Share row flag on/off; copy button accessible status; short article link that opens the canonical URL.
- Article save auto-fills SEO fields; manual SEO overrides persist and clear resets; authors can edit SEO on own drafts; inline video block renders with facade and rejects invalid URLs; fixed toolbar and `/` command menu appear.

## 7. Verification queue

- Payload 3.97 custom admin components/actions and form-state hooks; route/endpoint for duplicate-as-draft.
- CSS variables injection vs CSP (`style-src`/`style-src-attr`), first-paint variables, no flash.
- `@fontsource-variable/noto-kufi-arabic` 5.3.1 Alpine build and font loading; performance budget impact.
- Rich Results Test for `AnalysisNewsArticle`/`OpinionNewsArticle`; fallback to `NewsArticle` if rejected.
- Homepage/trending query plans/indexes; expiry behavior with cached edge HTML (300s TTL).
- Tag/trending/home purge targets with spy tests and real Cloudflare cache test.
