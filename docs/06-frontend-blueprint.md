# 06 - Frontend blueprint (Arabic RTL)

**Status:** Decided at the layout/route level. Visual tokens are the curated admin-selectable presets in [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md) (default `classic`); the owner may still supply a logo/brand asset. No arbitrary CSS/HTML theme editor.
**Related:** [`03-tech-stack.md`](03-tech-stack.md), [`07-seo-and-redirects.md`](07-seo-and-redirects.md), [`09-caching-and-performance.md`](09-caching-and-performance.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md).

## 1. Starting point: the Payload Website template

Start from the official Payload Website template as required. Before writing new UI:

1. Check whether the template's frontend already uses shadcn/ui or only shadcn-style primitives. Record the answer in the research log.
2. If it does **not** use shadcn/ui, use shadcn/ui only for new components and adapt the template's own styles for RTL by hand.
3. If it does, migrate its components with the current shadcn RTL migration command and then review them manually.
4. Remove template features not in v1 (blog-only blocks, unrelated collections, demo content) rather than leaving dead UI.

Per current shadcn docs (checked 18 Dec 2026):

- Automatic RTL transformation applies to projects created with the new CLI styles. Existing components are migrated with `pnpm dlx shadcn@latest migrate rtl [path]`.
- Calendar, pagination, and sidebar are not fully automatic; review them manually.
- Directional icons need `rtl:rotate-180` (or an explicit `rtl:-scale-x-100`) where the icon implies direction.
- Portal content (popover, dropdown, tooltip) may need `dir="rtl"` passed explicitly, especially with `tw-animate-css`.

## 2. Root document and fonts

### Public layout

```tsx
<html lang="ar" dir="rtl">
```

- `lang="ar"` and `dir="rtl"` on every public page.
- `<meta name="viewport" content="width=device-width, initial-scale=1" />` via Next viewport export.
- Font: install `@fontsource-variable/alexandria` (default for titles, labels and menus), `@fontsource-variable/noto-sans-arabic` (article text, and everything but headings in the Kufi pairing) and `@fontsource-variable/noto-kufi-arabic` (only for the `kufiHeadings` font pairing), self-hosted via bundled CSS; apply families through CSS variables/Tailwind theme tokens selected by `design-settings.fontPairing`. No runtime request to Google Fonts or any font CDN.
- Fallback stack: system Arabic fonts (`"Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif`); headings variable stacks `"Noto Kufi Arabic Variable"` first when the Kufi pairing is active.
- Body line-height around `1.75-1.9` for Arabic readability; headings around `1.25-1.4` (compact density never drops body below ~1.6).
- Use `font-display: swap` behavior from the packaged font CSS and preload only the variable font file(s) used above the fold. Do not preload every weight. If adding the Kufi font hurts the performance budget, drop the `kufiHeadings` option and update docs 03/06/22 and tests.

### Admin panel

- Enable official Arabic Payload translations: `@payloadcms/translations` + `ar`, `fallbackLanguage: 'ar'`, supported languages `{ ar }`. Payload sets RTL automatically for Arabic.
- The admin is locked to light mode with `admin.theme: 'light'` and uses the same self-hosted Noto Sans Arabic font as the public site. Brand, surface, text, border, focus, and radius tokens live at the top of `src/app/(payload)/admin-theme.css`, which is imported by the Payload layout. Keep one-off colours out of the CSS; change the variables there.
- Custom admin components live in `src/components/admin/` (`AdminBranding`, `AdminNav` + `AdminNavClient`, `AdminHome`, `site-brand.server`, `brand`) and are registered through `admin.components` in `src/payload.config.ts`. The login intentionally uses Payload's plain default form and only shows the current site-name wordmark (no intro, card, field icons, or footer design). The custom nav and admin browser titles read `site-settings.siteName` (via `site-brand.server.ts` and `lib/admin-metadata.ts`), so changing the site name updates the admin too. The custom dashboard shows live counts, recent articles, and shortcuts; authors are redirected to the Articles workspace and see **المقالات**, **الأخبار العاجلة**, and **ملفي الشخصي** in their nav (ADR-0028). Run `npm run generate:importmap` after changing component paths/exports.
- Admin icons are self-hosted SVGs in `backend/public/admin-icons/`, applied with CSS masks from `admin-shell.css` (ADR-0030) to nav links, dashboard cards, quick actions and the media upload dropzone. File uploads use a focused dropzone with a primary picker button; common text/textarea fields share radius, hover/focus and disabled states. Every collection and global sets `admin.hideAPIURL: true`, so Payload's API tab and direct API view are not exposed in the admin.
- Keep Payload's logical/RTL layout untouched unless a specific field is broken. Custom field labels, help text, error messages, and select options are Arabic.
- Admin-only globals (homepage, header, footer, site settings, design settings, flags) are hidden from authors via `admin.hidden: hiddenFromAuthors`; access rules remain the security boundary.

## 3. Design tokens and visual direction

Tokens are defined in `src/design/presets.ts` and selected from admin via the `design-settings` global ([`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md)). The owner may provide a logo/brand asset; any color changes happen by editing curated presets in code (with contrast tests), not through arbitrary CSS in admin.

| Token | Classic default | Purpose |
| --- | --- | --- |
| `--color-primary` | `#1F4E5F` | Links, active nav, buttons |
| `--color-accent` | `#B42318` | Breaking badge and key highlights only |
| `--color-bg` | `#FAFAF8` | Page background |
| `--color-surface` | `#FFFFFF` | Cards, sections |
| `--color-text` | `#14181C` | Body text |
| `--color-muted` | `#5B6470` | Metadata, captions |
| `--color-border` | `#E3E6EA` | Dividers/cards |
| `--radius` | `0.375rem` | Cards, buttons, inputs |

Variants (all via CSS variables/data attributes on `<html>`, no component forks): presets `classic` / `modern` / `bold`; `fontPairing` `sans` / `kufiHeadings`; `density` `comfortable` / `compact`; `headerStyle` `standard` / `centered`; `cardStyle` `flat` (default, borderless editorial cards) / `bordered` / `elevated`. Components must not hard-code hex colors; exact token values and contrast rules are in doc 22 section 1.

Rules:

- Text contrast at least 4.5:1 for body, 3:1 for large text; every preset/variant passes automated contrast checks in tests. Do not rely on color alone for breaking/featured/article-type.
- No dark mode on the public site in v1. Admin uses Payload's own theme support.
- Spacing/size scale with Tailwind utilities plus density variables; use logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`).
- No left/right physical classes in new code unless there is a documented LTR exception (for example, a `dir="ltr"` snippet such as a URL or phone number).
- Avoid fixed heights for Arabic text; allow wrapping and test long headlines at 320px.
- Touch targets at least 44 x 44 px on mobile.
- Design settings apply from the first HTML response (CSS variables on `<html>`); no client JS theming and no theme cookies.

## 4. Routes and page templates

| Route | File (planned) | Rendering | Cache | Notes |
| --- | --- | --- | --- | --- |
| `/` | `app/(frontend)/page.tsx` | Dynamic server-render | Public, 300s edge | Homepage global + fallbacks; sections assembled through registry slots |
| `/article/[id]/[[...slug]]` | `app/(frontend)/article/[id]/[[...slug]]/page.tsx` | Dynamic | Public, 300s edge (canonical 200 only) | Strict numeric `[id]`; wrong/missing/leading-zero slug variants 308 to canonical encoded `/article/{id}/{slug}` (ADR-0005); non-numeric/missing falls through to redirect check then 404 |
| `/authors` | `app/(frontend)/authors/page.tsx` | Dynamic | Public, 300s edge (noindex if empty) | Staff directory; only accounts with at least one published article; public profile projection (no email/private account data) |
| `/author/[id]/[[...slug]]` | `app/(frontend)/author/[id]/[[...slug]]/page.tsx` | Dynamic | Public, 300s edge (canonical 200 only) | Author profile and paginated works; canonical `/author/{id}/{name-slug}`, page N `/page/N`; missing/wrong slug and leading-zero id 308 to canonical; private/non-writing users 404 |
| `/category/[...path]` | `app/(frontend)/category/[...path]/page.tsx` | Dynamic | Public, 300s edge | Handles nested path and trailing `/page/[n]`; resolver validates category |
| `/tag/[slug]` | `app/(frontend)/tag/[slug]/page.tsx` | Dynamic | Public, 300s edge | Thin wrapper; checks `tags` + `tagPages` flags; indexability gate (description + 3+ published articles) |
| `/tag/[slug]/page/[page]` | `app/(frontend)/tag/[slug]/page/[page]/page.tsx` | Dynamic | Public, 300s edge | Page N ≥ 2; `/page/1` redirects or 404s to page 1 canonical; inherits indexability |
| `/trending` | `app/(frontend)/trending/page.tsx` | Dynamic | Public, 300s edge | Thin wrapper; checks `trending` + `trendingPage` flags; "رائج الآن" list (manual and automatic, ADR-0034) |
| `/trending/page/[page]` | `app/(frontend)/trending/page/[page]/page.tsx` | Dynamic | Public, 300s edge | Page N ≥ 2; page 1 canonical `/trending` |
| `/stories`, `/stories/page/[page]` | `app/(frontend)/stories/page.tsx`, `app/(frontend)/stories/page/[page]/page.tsx` | Dynamic | Public, 300s edge | All shown stories; 404 when the `stories` flag is off |
| `/search` | `app/(frontend)/search/page.tsx` | Dynamic | No cache, noindex | `q` and `page` query params; checks `search` flag (404 when off) |
| `/robots.txt` | `app/robots.ts` | Static | Public | No DB |
| `/sitemap.xml` | `app/sitemap.xml/route.ts` | Dynamic route handler | Public, 300s edge | XML with explicit cache headers; merges registry sitemap providers |
| `/news-sitemap.xml` | `app/news-sitemap.xml/route.ts` | Dynamic route handler | Public, 300s edge | Last 48h articles; canonical `/article/{id}/{slug}` URLs |
| `/{slug}` and misses | `app/(frontend)/[...slug]/page.tsx` | Dynamic | Public, 300s edge for 200 only | Published page first, then redirect record, then `notFound()` |
| 404 | `app/(frontend)/not-found.tsx` | Static-ish | No cache/Cloudflare default | Arabic message + home/search links |

Route groups such as `(frontend)` are not part of the URL. `proxy.ts` only sets cache headers for GET/HEAD public paths and bypasses admin/API/preview; it is **not** an authorization layer. Optional-module route files are thin wrappers that check their flag before querying and call `notFound()` when disabled ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)). Legacy `/articles/...` is not a public route.

### 4.1 Header and footer

- Header: a slim primary-color top bar with the Arabic date and the site description, plus social links from the `footer` global as inline SVG icons (no third-party requests). Main row: logo or site name at the start (right in RTL), desktop nav, and icon-style search/link + mobile menu actions (search hidden when the `search` flag is off). A logo can hide the site name (`showSiteName: false`) and uses a selectable frame aspect (`original` media ratio, `1:1`, `4:3`, or `16:9`) with the whole logo contained without cropping (ADR-0029).
- Mobile menu uses an accessible full-screen Dialog with focus trapping and `dir="rtl"`; trigger and close controls are icon buttons with Arabic `aria-label`s.
- `headerStyle = standard`: logo/site name at start, nav inline, actions at end. `headerStyle = centered`: centered logo/site name row with nav below; mobile Sheet unchanged.
- Nav links combine the `header` global's manual **روابط إضافية** with automatic top-level categories (maximum 8; the rest go under **المزيد**). Parent categories expose recursive child links in desktop hover/focus dropdowns and mobile `details` accordions; manual links that duplicate a category path are hidden while categories are enabled. `showCategories` and `categoriesPosition` control this, and each category's `navOrder` controls its position. Desktop category panels are flat white surfaces with a primary top rule, separated rows and a filled triangle caret; mobile uses rotating accordion carets. External manual links use `target="_blank" rel="noopener noreferrer"`.
- Footer: primary-color background with surface-color text (the contrast of a custom primary color on the surface color is already checked on save) and a darker copyright strip. Site name, description and 44px social icons; automatic **الأقسام** and **الصفحات** columns; optional extra admin columns. Lists longer than six links use two columns. External links use `rel="noopener noreferrer"`.
- Skip link at the top: "تجاوز إلى المحتوى" pointing to `#main`.
- Header/footer text must not overflow at 320px; allow wrapping.

### 4.2 Home page

Order on mobile and desktop (sections come from registry `homepageSections`; each checks its flag and returns `null` when empty/disabled):

1. **Animated top news bar** (new owner-requested exception to the earlier no-auto-moving rule): a slim, full-content-width bar in a rounded frame above the hero ([ADR-0043](adr/0043-breaking-news-look.md)) with a label (the red «عاجل» pill when every headline is breaking, otherwise a dark «آخر الأخبار») and the top 10 ticker stories moving horizontally left-to-right (owner-requested opposite direction) in a CSS marquee. `homepage.topBarEnabled` (default on) turns the bar off. `homepage.topBarSource` selects its sources: `both` (default: **الأخبار العاجلة** rows first, then latest articles), `breakingOnly` (manual breaking rows only, label "الأخبار العاجلة"), or `latestOnly` (latest articles only). Manual headlines carry the red "عاجل" label unless the editor chose a normal headline; if any shown row is normal, the bar's label is "آخر الأخبار". A headline with an image or video and no other link opens it in a dialog. Each article item can show headline and time. Hovering/focusing the bar pauses it, the duplicate track is `aria-hidden` and non-focusable, and `prefers-reduced-motion` disables the animation, hides the duplicate track and toggles the bar to a horizontally scrollable static strip. The bar does not auto-play sound and never uses a third-party script. It is server-rendered (`NewsTickerBar`) with no client state; the owner removed the visible pause/resume button.
2. **Top news area** (selected by `homepage.topLayout`; the animated top bar above has its own switch):
    - `leadListCards` (default, owner reference top design): main story as the large overlay feature on the right, up to 3 "أخبار أخرى" rows (thumbnail, category, title, time) on the left, and up to 4 cards below. The side rows use a compact gap and the desktop feature height matches the stacked rows. It uses the same image/list/overlay primitives and tokens as category design 1. Articles are automatic: the newest published articles from every category, de-duplicated, up to 8. There is no visible section heading, matching the reference top composition; the main feature image gets `priority`. On desktop, the **"على مدار الساعة"** ticker is a transparent left rail beside this top block, showing up to five rows selected by `homepage.tickerSource` (`both` default, `breakingOnly`, or `latestOnly`) so the rail height matches the top; on narrower screens it stacks below the top block. This restores the ticker that the earlier top replacement had hidden.
    - `threeColumns`: the main story with **"على مدار الساعة"** under it in the middle and large and small stories on each side. The list is a timeline with «منذ 8 دقائق» times; breaking news at its start stands in a tinted «عاجل» block ([ADR-0043](adr/0043-breaking-news-look.md)).
    - `classic`: retains the old top arrangement. The main story is a large image (`sizes` tuned) with category link, article-type badge if not `news`, headline as H2, excerpt, byline/time, and the **"على مدار الساعة" ticker rail** on the left (look, order, row count and highlight come from its homepage settings, ADR-0032; images only on headlines that have one; same height as the stories beside it above 1100px with inner scrolling, two columns on tablets, all rows in one column on phones). Below it, **"أخبار أخرى"** is up to 4 compact media rows in a two-column grid on desktop/one column on mobile, excluding breaking articles.
3. **Trending "رائج الآن"** (`trending` flag; `homepage.showTrending`; if items exist): up to 5 articles by `homepage.trendingMode` — pinned `trendingStories`, then active flagged, then automatic picks that skip articles already in the top block (ADR-0034) — no auto-moving carousel, "المزيد" link to `/trending` only when `trendingPage` flag is on; never computed from views/likes. It is an open newspaper layout without a panel: the first article has a large image with number, headline and excerpt below it; the next four are rows (number, headline, small image) separated by thin rules. From 1024px the rows sit beside the first article behind a column rule; from 640px they form two columns under it; phones use one column.
4. **Category sections**: for each homepage section, title (category name) links to category page; latest articles come from that category and descendants. The chosen category may be a parent or child category; content never leaks from its parent or siblings. Each section row has a `layout` design choice; new designs set their article count automatically and the manual `limit` field is shown only for `cards`. Top-level categories are added automatically with default `cards` settings unless excluded; existing/stored rows keep the admin's order and design, and removing a row persists an exclusion so it does not return on the next read (clearing the exclusion or adding the category row back re-enables it). A per-section `showSubcategories` toggle (default on) adds immediate child-category chips under the heading; designs without base chips show a chip row when they have visible children, while the video and podcast designs also keep their "all" link when no child chips are visible. Subcategory chips are buttons, not links: a click swaps the section body in place for that subcategory's articles in the same design (preloaded with the page), the main-category chip restores the section, and the visitor stays on the homepage. The subcategory page is reached only through the "كل مقالات …" link under the swapped content; a subcategory without articles shows a short empty message.
   - `cards` (default): the existing adaptive card grid (2-8 cards, 1-4 columns by count/width, "المزيد" link).
   - `featureListCards`: one large feature card (right), three side rows (left), four bottom cards (owner reference 1; 8 articles automatically).
   - `mixedMedia`: two large overlay cards, four compact rows, two image/video cards below (reference 2; 8 articles automatically).
   - `pressPanels`: 3×2 press rows plus up to two side category panels, each with two cards (reference 3; 6 main articles automatically + optional side categories).
   - `videoMosaic`: one large video feature plus a 2×2 tile grid; the chips show the section's main category plus its child categories automatically (reference 4; 5 articles automatically).
   - `documentary`: a large video feature plus three excerpt rows (reference 5; 4 articles automatically).
   - `podcastCarousel`: heading/chips plus a manual, no-autoplay cyclic 3D coverflow; the active card is centered and lit, while the previous/next cards are rotated, dimmed and placed left/right. Square previous/next buttons flank the active card and navigation wraps. It shows up to 5 articles automatically from the selected category and its descendants (reference 6).
   - **Open story designs** ([ADR-0042](adr/0042-open-story-section-designs.md)), all with an automatic count. Most start with one open story: the picture on the right, its title, summary and a button beside it (stacked on phones).
     - `storyCards`: open story and four cards (5). `specialFile` is the same with the section title on a wide banner in the brand colour.
     - `storySlider`: open story and a sliding row of cards (9). `cardSlider`: only the sliding row (8).
     - `opinion`: open story with reading time, its writer's photo, name and short profile, and a share button; then three stories led by the writer's photo or initials, each under a thin line (4). The admin can add it for any category and limit it to articles of type «رأي».
     - `storyRows`: open story and three small ones on a tinted band that fills the window width (4).
     - `longReads`: the same band in dark, with four tall pictures (5). `videoStage`: dark band with a sliding row (8).
     - `numberedList`: eight numbered rows in two columns, one on phones (8).
     - `newsGrid`: three columns of three cards with thin rules; two columns and eight cards below 768px (9).
     The sliding row scrolls by touch, arrows or keyboard, shows its place with dots, and never moves by itself.
   New designs use the rounded dark-overlay cards, source/time meta, play badges, and round section-arrow headings from the owner's references while using the existing design tokens (no per-design palette; global primary/secondary colors come from design settings and can be overridden with accessible custom colors). The play badge appears only when the article has an article-level uploaded/URL video or an inline `videoEmbed` block in its content, and is a non-interactive marker; the card image/title opens the article normally, where the existing article video player handles playback. No video/player is loaded on the homepage. Skip empty sections.
   - **Side dots** (`SectionDots`): from 1024px, a fixed column of dots at the right edge, one for the top of the page and one for each section on it. The current one is longer and in the brand colour, hovering shows the section's name, and a click goes there. It is added after the page loads; without JavaScript there are no dots.
5. **Authors strip** ("كتّاب المنصة"): after the category sections, up to 4 staff with published works, each with avatar or initials, name, job title, short bio, published-work count, and links to their author page; the shared card is intentionally unboxed and typographic with an arrow CTA. `/authors` has an open header with a plain author/article count line and bottom rule, and author profiles have an open avatar/name/role/bio header with a bottom rule; the section links to `/authors`. Bylines throughout the homepage link to author pages.
6. No newsletter in v1. Keep reading flow single-column on mobile.
7. **Ads** ([`26-ads.md`](26-ads.md)): up to five places between these blocks, each labelled **إعلان**. A place with nothing to show takes no space.
8. **News brief «موجز الأخبار»** ([ADR-0038](adr/0038-automatic-news-brief.md)): the title and update time above a horizontal timeline of «عاجل» headlines, newest first. Readers swipe, drag, or use the arrow buttons or keys; it never moves by itself. The admin chooses its position. Nothing is rendered while it is off or has no brief.
9. **Stories «القصص»** ([ADR-0039](adr/0039-stories.md)): a row of circles right under the top news bar. A press opens the story over the page. Hidden while there are no stories, or when the flag or `showStories` is off.

Performance note: the top feature image (and the classic hero main image) gets `priority`; the text-only ticker/bar adds no extra LCP image. The top bar is server-rendered with a CSS-only marquee and no client JavaScript; reduced-motion users get a static scrollable strip.

Top lead selection (server-side, automatic): main = newest published article from any category, skipping an active breaking article so it is not repeated against the ticker highlight (the newest is used if every article is breaking). Secondary = next newest published articles, excluding main and active breaking IDs. The old `mainStory` / `secondaryStories` admin fields were removed. Ticker = latest 8 plus any breaking rows not already in that set, sorted newest-first; the top bar uses the first 10 of those rows. If there is no ticker content, the hero becomes one column. Trending as in [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md) section 2.2; trending never counts views/likes. If no published articles at all, show a neutral Arabic empty state (no fake content).

### 4.3 Article page

A click on an article inside the site opens the story in a **panel over the current page** ([ADR-0040](adr/0040-article-panel.md)). The full page below is for direct visits, refreshes, search engines and the panel's «فتح صفحة المقال كاملة» button.

One centred 48rem reading column (the owner chose the aljazeera.net article page as the model; code and design are our own). A thin reading progress line stands at the top of the window, and a **topics bar** (the 8 tags used most in the 20 newest articles; only with the `tags` and `tagPages` flags and at least 3 topics) stays in view while reading.

Structure:

1. **Visible breadcrumb:** الرئيسية (linked to `/`) › ancestor categories (linked) › primary category (linked) › current article title (not linked). RTL separators/flipped chevrons. The same visible trail feeds the `BreadcrumbList` JSON-LD via the page graph ([`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md)); do not mark up invisible breadcrumbs. On phones (640px and below) the current title is visually hidden in the trail because the H1 directly below shows it.
2. H1 title, preceded by a compact category kicker (linked to the category), the optional text badge for `articleType` when not `news` (تحليل / رأي / مقابلة), and a "فيديو" badge when the article has an uploaded `videoFile` or a valid `videoUrl`.
3. Summary/excerpt as lead paragraph.
4. Author row (avatar when a public profile exists, name linked to `/author/{id}/{slug}`, optional job title), then the dates: publish time (`formatArticleTime`: "اليوم 14:30", "أمس 14:30" or "18 ديسمبر 2026، 14:30", in `SITE_TIMEZONE`) and "آخر تحديث" only for edits at least 10 minutes after publish (`formatArticleUpdate`; clock only on the publish day). Then one row with the share buttons, the reading time ("قراءة في N دقائق", only when the `readingTime` flag is on) and the **أ+ / أ−** text size control. The size (90–150%) is stored only in the reader's `localStorage`, applied as `data-reader-size` on `<html>` by a small inline script before first paint, and scales the summary and body text.
5. Share bar (only when `shareButtons` flag is on), under the dates and again after the hashtags: icon buttons for X, Facebook, Telegram, WhatsApp, and copy link. Plain anchor URLs with `encodeURIComponent(canonicalUrl)`; each button has an Arabic `aria-label`; copy button is a small client component using `navigator.clipboard` with an accessible status message ("تم نسخ الرابط"). No third-party share scripts, no share counts.
6. Hero media: `next/image` at 16:9, `priority` (LCP element), rounded, inside the 48rem reading column, sizes `(max-width: 800px) 100vw, 768px`, width/height from media doc to prevent CLS, `alt` from media alt. Caption and credit below if present. If the article has an uploaded `videoFile` or a valid `videoUrl` (upload preferred), the hero slot shows the click-to-play video player instead, using the cover image as its poster/facade.
7. Rich text body rendered from Lexical JSON with Arabic typography (up to 1.25rem text, 1.85 line-height):
   - prose width comfortable (~65-75 characters), line-height increased;
   - headings, lists, blockquotes, figures with captions, inline images, and validated inline video blocks rendered with the same click-to-play facade;
   - links styled and underlined; external links get `rel="noopener noreferrer"`;
   - inline images use `next/image` with width/height and lazy loading;
   - quotes are large centred cards; H2/H3 have a button that copies a link to them (`shareButtons` flag);
   - «أخبار مقترحة»: two related articles after the fifth paragraph or later in long stories (`suggestionIndex`), never beside an ad.
8. Hashtag chips (only when `tags` flag is on): each tag rendered as `#` + tag title; linked to `/tag/{encodedSlug}` only when `tagPages` flag is on, otherwise plain non-linked chips. See [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md). Never display view/like/reaction counts.
9. The public author card (avatar, name, job title, bio, work count, profile link) ends the reading column. Below it, across the wider shell: "المزيد من مقالات الكاتب" (up to 4), the related articles, and "آخر الأخبار" (up to 6), as two-column rows with the picture at the end (`StoryRows`). No story is offered twice on the page. The only thing beside the story is the `article_rail` ad on screens above 1120px; without one the story is centred.
10. Related articles (only when `relatedArticles` flag is on): automatic only. Published candidates from the same category and shared tags are scored (2 points per shared tag, 1 for the same category), then ordered by score and newest `publishedAt`; up to 3 (5 when two of them stand inside the text), with latest published articles filling remaining slots. The legacy manual field is ignored. Adaptive card grid (count-matched columns) across the wider article shell. On phones each one is a row with a small photo beside the title.
11. Back-to-category link.
12. **Ads** ([`26-ads.md`](26-ads.md)): up to seven places: above the title, before, inside (after about the 3rd and 8th paragraph) and after the text, in the rail, and at the page end.

Edge cases:

- Draft/unpublished/missing ID → check redirects, then 404 (never render a draft to anonymous readers).
- Old/wrong/missing slug or leading-zero ID for a published article → 308 canonical redirect to `/article/{id}/{currentEncodedSlug}` before rendering (byte-identical canonical path only renders 200).
- Malformed percent-encoding or non-numeric ID → redirect lookup then 404 (never 500).
- Very long words/URLs: `overflow-wrap: anywhere` only where needed; don't break Arabic words oddly.
- Mixed English/number tokens: wrap in `<bdi>` or set `dir="auto"` on user-entered text containers and inputs; test.

### 4.4 Category page

- Resolve category by full nested path (slugs from root, each segment decoded/encoded via `lib/urls.ts`). If path does not match a category, check redirects; else 404.
- Page title (H1) = category title; optional description below.
- Visible breadcrumb: "الرئيسية" > ancestor categories > current. Current is not a link. The page graph renders matching `BreadcrumbList`, `CollectionPage`, and `ItemList` JSON-LD (see doc 21).
- Subcategories: `CategorySectionNav`, text tabs on the header's bottom rule. **الكل** first, then the subcategories in `navOrder`; the current one is underlined. A subcategory without children shows its parent's tabs, so the bar stays while moving between them. Tabs wrap on desktop and scroll sideways in one row on phones. No bar when there are no subcategories.
- Page 1 opens with its newest article as `LeadStory` when the page has 4 or more articles; the rest follow in a grid of up to three columns.
- Article grid: 10 per page, newest published first, including articles in descendant categories. Card: image (lazy, width/height), category label, optional article-type badge, title, excerpt (clamped), date; RTL order; no view/like counts.
- Pagination:
  - Page 1 URL `/category/{path}`; page N URL `/category/{path}/page/{N}`.
  - Parse in the single `[...path]` route: trailing `page/{number}` is pagination; the remaining segments are the category path. Category path segments cannot be `page` followed by a number (reserve slug `page`).
  - RTL pagination controls: "السابق" and "التالي"; arrows flipped with `rtl:rotate-180`; page numbers use Western digits. Invalid page (<1 or > total pages, non-numeric) → 404. Default: category pagination is indexable with self-canonical per page (page 1 canonical `/category/{path}`, page N canonical itself; `/page/1` redirects/404s and is never canonical).
- Empty category: Arabic empty state, still 200 with canonical.

### 4.5 Tag hub page `/tag/{slug}`

Full behavior in [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md) section 5.2. Summary:

- Wrapper checks `tags` and `tagPages` flags; disabled → 404.
- Real tag first; if slug not found check Redirects plugin rows, then 404.
- Visible breadcrumb الرئيسية › `#tag title`; H1 `# {title}` (with accessible "وسم" label); optional description; article grid 10/page, newest published first; RTL pagination; empty state 200.
- Indexable only when `description` non-empty AND published count ≥ 3; otherwise `noindex, follow` (all pages) and excluded from sitemap. Thin tag pages still render valid `CollectionPage` + `ItemList` (when items exist) + `BreadcrumbList` JSON-LD.
- Page N: `/tag/{encodedSlug}/page/{N}`; page 1 canonical `/tag/{encodedSlug}`; page N self-canonical.

### 4.6 Trending page `/trending`

Full behavior in [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md) section 2.4. Summary:

- Wrapper checks `trending` and `trendingPage` flags; disabled → 404.
- H1 "رائج الآن"; visible breadcrumb الرئيسية › رائج الآن; short intro line; the same feature block as the homepage for ranks 1–5 on page 1, then numbered rows with excerpts (two columns from 640px), manual picks first, deduped, 10/page, pagination; empty state 200.
- `noindex, follow` when there are zero items; indexable + listed in sitemap when at least one item. Page N self-canonical.
- Editorial only: never computed from views, likes, or traffic; no engagement counters.

### 4.7 Search page

- Form: label "ابحث في الموقع", input name `q`, submit "بحث"; GET `/search`; input `dir="auto"`; preserve query.
- Results: 10 per page; each card links to article and shows title, excerpt, category, date, optional thumbnail.
- Pagination uses `?q=...&page=N`; links built with `URLSearchParams`; noindex; robots disallowed.
- Empty query: show a short prompt and maybe latest articles? Default: prompt only.
- No results: "لا توجد نتائج..." with suggestions to try fewer/different words; show the normalized query? Show original user query escaped by React, not raw HTML.
- Query handling: trim, cap length at 100 chars, max 8 tokens; ignore extra tokens; invalid page → 1 or 404 (default 1 for search). Server-side only.
- Loading: form submits as normal GET; optional lightweight pending state if using client form, but not required.

### 4.8 Static pages and contact form

- `/about`, `/privacy-policy`: render `pages.layout` blocks. Content block uses Lexical renderer with prose styles.
- `/contact`: content block + form block referencing the seeded contact form. Form block renders only when `contactForm` flag is on; when off, show a neutral Arabic "النموذج غير متاح حالياً" message and the server-side submission gate rejects writes.
- Form renderer: use the template/Form Builder renderer adapted to RTL; fields have Arabic labels, `dir="auto"` where appropriate, required indicators, helper/error text associated with `aria-describedby`, focus moves to the first error on failed submit. Client validation messages Arabic; server errors mapped to a general Arabic message without leaking internals.
- Submit through a server action/app route wrapper that checks the `contactForm` flag before creating the submission via Local API with `overrideAccess: false` (or the plugin endpoint only if the gate and rate limits are verified); do not expose admin tokens. Disable the button while submitting. Show an inline Arabic success panel with `role="status"` or redirect to a configured confirmation page.
- Spam: expect 429 rate-limit responses; show "تم استلام طلبات كثيرة. حاول بعد قليل." Do not reveal whether a field triggered spam checks.
- Optional SMTP notification is out of the critical path; the form must work when SMTP is not configured.

### 4.9 404 page

- Arabic message: "الصفحة غير موجودة" with explanation and links to home, search, and top categories if cheap.
- Proper HTTP 404 status via `notFound()`. No `noindex` meta is strictly required, but add `robots: { index: false }` if using metadata.
- No auto-redirect to home (bad for users and SEO).

### 4.10 Error boundary

- `error.tsx` (client component) with Arabic apology and retry button; do not show stack traces. Log server-side errors to container logs. 500 responses are never cached by Cloudflare.

## 5. Component plan

Server components by default. Add `'use client'` only for:

- Mobile menu (focus management).
- Copy-link share button.
- Interactive form fields/validation according to the Form Builder renderer.
- Any component that genuinely needs browser state.

Presentational components (planned names; match template where possible):

- `SiteHeader`, `SiteFooter`, `MobileMenu`, `SocialLinks`, `SocialIcon`, `icons` (inline SVG icons; no brand-icon package)
- `QuickNewsMediaButton` / `QuickNewsMedia` (thumbnail and dialog for the image or video of a manual headline in both bars; video uses the article `VideoPlayer`, so YouTube and Vimeo load only on click; ADR-0035)
- News cards: the headline link covers the whole card (`::after`, end of `globals.css`); other links and buttons in a card stay above it. A new card type must be added to those lists.
- `NavProgress`: line at the top from a click on an internal link until the next page is there
- `NewsTicker` ("على مدار الساعة" box; `timeline`, `box` or `simple` look from the homepage settings, ADR-0032), `NewsTickerBar` (server-rendered animated top bar; its label is the red «عاجل» pill when every headline is breaking; no visible pause control; hover/focus pause and reduced-motion fallback), `NewsTime` (headline time that keeps counting: «منذ 8 دقائق», the date after a day; ADR-0043)
- `LeadStory` (homepage lead with priority image), `StoryList` (media/text compact rows), `SectionHeader` (consistent section headings)
- `src/features/homepage-sections/`: allowlisted layout registry + renderer for the six new category-section designs; `SectionHeading`, `SectionChips`, `SectionMeta`, `OverlayCard`, `MediaCard`, `MediaRow`, and the cyclic 3D `PodcastCarousel` client component
- `AuthorAvatar`, `AuthorCard` (grid/sidebar variants), `AuthorsSection` (homepage authors strip); bylines link via `authorPath()`
- `TrendingSection` (feature slot; uses `SectionHeader`), `TrendingFeature` and `TrendingRow` (shared with `/trending`; rows reuse `MediaRow`)
- `ArticleCard` (variants: hero, secondary, grid, compact/list; respects `cardStyle` variables; on default `flat` style, grid cards are borderless with larger smooth media corners, a 3:2 image frame, kicker, clamped title/excerpt and bottom-anchored meta; fixed image aspect ratios with `MediaImage cover`)
- `ArticleMeta` (linked author, dates, category, optional `ReadingTime`)
- `ArticleTypeBadge`, `TagChips` (feature slots)
- `ShareLinks`, `CopyLinkButton`
- `Breadcrumbs`
- `Pagination`
- `CategorySectionNav` (tabs built by `lib/category-section-nav.ts`)
- `RichText` / Lexical renderer (template component adapted for RTL and safe links; renders validated `videoEmbed` blocks with `InlineVideo`)
- `Media` / `MediaImage` wrapper around `next/image` with size selection, fallback, and optional `cover` crop for fixed-ratio frames
- `VideoBadge`, `VideoPlayer` (shared click-to-play cover; privacy-enhanced YouTube/Vimeo iframe), `DirectVideoPlayer` (Arabic custom controls for uploaded/direct files: timeline, 10-second skips, volume, speed, picture-in-picture, full screen, keyboard keys), `ArticleVideo` (article hero slot)
- `JsonLd` (escaped single graph script from `lib/seo/schema.ts`)
- `EmptyState`
- shadcn/ui primitives for new UI: `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `Card`, `Badge`, `Breadcrumb`, `Sheet`, `Dialog` (only as needed). Do not add unused primitives.

Optional components are contributed through registry slots and check their feature flag before rendering ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)); shared UI never imports optional feature components directly.

## 6. Images and media in the frontend

- Build a `getMediaImage(doc, preferredSize)` helper that returns `{ url, width, height, alt }` and falls back if the preferred generated size is missing.
- URLs from Payload must be root-relative for Next/Image (see media doc `afterRead` normalization). Never send the browser to an external bucket.
- Use explicit `width` and `height` (or `fill` with a fixed aspect-ratio container) to keep CLS near zero.
- Only the hero/main story image on home and the article hero get `priority` (or `fetchPriority="high"`). Everything else stays lazy.
- `sizes` must reflect actual layout breakpoints. Do not use `100vw` for a card in a multi-column grid.
- Use `next/image` with WebP as the default optimized format (`images.formats: ['image/webp']`); AVIF is deferred until Cloudflare cache-key/`Vary: Accept` behavior is verified (see [`09-caching-and-performance.md`](09-caching-and-performance.md)). Keep one or two quality steps (e.g., 75; test Arabic text in images at quality 75). Verify Next 16 `qualities` config requirement at build.
- Alt text comes from media `alt`. Decorative images use empty alt and `aria-hidden` where appropriate. Do not duplicate caption as alt.
- No background-image hero with CSS; use `next/image` so optimization and dimensions apply.
- Media captions/credits are optional; display under the image.

## 7. Dates, numbers, and mixed text

- Formatters live in `lib/format.ts` or `lib/arabic.ts`:
  - `formatDate(date, timeZone)` → `Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeZone })`.
  - `formatDateTime` for article timestamps; `formatClockTime` for ticker rows (24-hour clock, e.g. 22:59); `formatNumber` with `Intl.NumberFormat('ar-u-ca-gregory-nu-latn')` or plain Latin digits.
- Never use Arabic-Indic digits in URLs, form inputs, pagination, dates, or analytics. Western digits everywhere by default.
- Gregorian calendar default. Hijri is out of scope in v1.
- `<time datetime={iso}>` always carries the ISO timestamp.
- Use `<bdi>` or `dir="auto"` around mixed user content (titles, excerpts, captions, author names, tag names). Do not force `dir="rtl"` on an English-only URL or email; set `dir="ltr"` with `text-align: start` on those specific spans while keeping the surrounding layout RTL.
- Test examples: "تقرير CNN عن 5 محطات", "ارتفع الناتج 12.5% في 2026", "email@example.com", "https://example.com/path".

## 8. Accessibility checklist

- One H1 per page; logical heading order.
- Landmarks: `header`, `nav` with Arabic `aria-label`, `main#main`, `footer`, `article`.
- Keyboard-operable menu, search, share copy, pagination, form; visible focus ring.
- Focus trap and return focus for mobile menu.
- `aria-current="page"` on active pagination/breadcrumb where appropriate.
- Form labels are real `<label>` elements; errors have `role="alert"` or `aria-live`; success status announced.
- Language changes inside Arabic content marked with `lang="en"` only when a whole phrase is English; don't over-mark single Latin words.
- Motion: respect `prefers-reduced-motion`. The single allowed auto-moving element is the top news bar; it pauses on hover/focus and becomes a static horizontally scrollable strip under reduced motion. The owner removed the visible pause/resume button; revisit WCAG 2.2.2 pause-control coverage before launch. No auto-moving carousel/news sections elsewhere. Slides inside an opened story advance by themselves, with a pause button (ADR-0039).
- Images have alt; icons-only buttons have Arabic `aria-label`.
- Test with keyboard only and a screen reader on the main flows if possible.

## 9. RTL manual review list

Automated class migration is not enough. Manually check on mobile and desktop:

- [ ] Header: logo at start (right), menu trigger and sheet slide direction, focus order.
- [ ] Navigation dropdowns/popovers: open toward the inline-end side, text alignment, portal `dir="rtl"`.
- [ ] Breaking strip: horizontal scroll direction and start position.
- [ ] Cards/grids: reading order right-to-left, image/text alignment.
- [ ] Article body: lists, blockquotes, figures, inline images, links with icons.
- [ ] Share icons: no directional icons; copy button feedback.
- [ ] Breadcrumbs: separator direction and chevron flip.
- [ ] Pagination: "previous" on the right (start) and "next" on the left (end)? Follow Arabic reading conventions; test arrows physically point the correct way. Flip arrow icons with `rtl:rotate-180`.
- [ ] Tables in admin and any public table; inputs with mixed text.
- [ ] Dialogs/sheets/toasts: close button at end, animation direction, content `dir`.
- [ ] Dates, numbers, and percentages with Latin digits inside Arabic text.
- [ ] Long Arabic and mixed-language strings at 320px; no overflow/clipping.
- [ ] Print? Not required in v1.

## 10. Frontend performance budget

Targets (to verify in lab and field):

| Metric / budget | Target |
| --- | --- |
| LCP (75th percentile, mobile) | <= 2.5 s |
| INP (75th percentile) | <= 200 ms |
| CLS (75th percentile) | <= 0.1 |
| Initial JS on article page (gzipped) | As low as practical; no heavy carousel/analytics/share SDKs. Compare against template baseline. |
| Hero image | Correct `sizes`/`priority`; WebP by default (AVIF deferred); no oversized 1920 image on 360px screens |
| Font | Self-hosted, variable, only needed subset; no layout shift |
| Third-party scripts | None in v1 |

Implementation rules:

- Server components by default; keep client components small and leaf-level.
- Do not import the whole icon library into client components if tree-shaking is uncertain; direct icon imports or the template's pattern.
- No client-side data fetching for page content. No hydration of article body text.
- Use CSS for layout and simple interactions; avoid JS-driven carousels.
- Use `next/font`/Fontsource font-display swap and metric-compatible fallback to reduce CLS.
- Measure with Lighthouse/PageSpeed on production-like data and Cloudflare-proxied URL before launch; record results in the launch report.

## 11. Admin (Arabic RTL) UX

- Payload Arabic translations enabled; test admin right-to-left layout for fields, date picker, Lexical toolbar, media picker, tables, and relationship drawers.
- Light admin/login: `admin.theme: 'light'`, simple site-name wordmark on a plain Payload login form, icon-led nav/cards/quick actions, warm off-white surfaces, dark teal primary actions, red newsroom accents, rounded form/upload controls, and a shared theme token file. Admin branding/browser titles follow `site-settings.siteName`; no API tab is shown. The eight-card content group uses four columns above 1440px so its dashboard rows stay full, and dashboard card `+` buttons render as one clean circle with the glyph centered. Verify the simple login, nav/open state (mobile nav is a fixed overlay below 768px), dashboard, media upload, article list, article editor, SEO metadata group, design settings and 390px admin layout after changes.
- Hide admin-only collections/globals from authors (see permissions doc).
- Article edit screen (ADR-0010): three tabs. **المقال**: title, excerpt (auto from the body when empty), cover upload, body, category, hashtags chip input, uploaded video. **خيارات متقدمة**: slug, cover caption, video URL/title, article type, publication date, and the admin-only flags (`featured`, `breaking`, `trending`, `trendingUntil`), with admin-only visibility. **SEO**: auto-filled editable title/description/keywords/image plus plugin preview/overview. `author`, `authorName`, and the legacy manual `relatedArticles` field are hidden. The content editor has a persistent formatting toolbar plus `/` commands for headings, lists, links, uploads and the video block (uploaded video or validated URL). Hashtags use a text input that resolves/creates managed tags. **Current fallback:** `auditArticle` warnings are logged server-side on publish and the Preview button opens the shared effective-SEO page; the richer client checklist panel is deferred.
- Tags collection screen: admin curates title/slug/description/aliases; authors see read/create only; deletion guard message is Arabic; indexability hint shown.
- Design settings screen: Arabic-labeled selects for preset/font pairing/density/header/card style with a help note that saving purges the cache; no free-form CSS field. Optional swatches are a Should item.
- Feature flags screen: admin-only group of Arabic-labeled switches with dependency validation messages.
- Trending/home: admin chooses `trendingMode` (manual then automatic, automatic only, manual only), pins `trendingStories` (max 5; hidden in automatic mode) and toggles `showTrending`; article editor exposes `trending`/`trendingUntil` to admins. Help text says views are not used.
- Author view: clear "حفظ كمسودة" action and a visible note that publishing is done by an admin. Do not show broken publish buttons.
- Admin article/page preview: implemented by Payload `admin.preview` links to `/next/preview?secret=...&path=...`. The route requires the preview secret **and** a staff session, authorizes the target with `overrideAccess: false` (authors: own article drafts only; admins: any draft/page), builds the redirect from the stored document, and enables Next draft mode. Preview/draft responses are `noindex, nofollow`, `no-store`, drop JSON-LD, and show an exit banner. Only same-origin relative preview targets are accepted.
- Media edit screen: alt required, caption/credit optional, image preview sizes. Warn in help text: "لتغيير صورة منشورة، ارفع صورة جديدة واستبدل المرجع؛ لا تستبدل الملف نفسه."
- All custom validation and field descriptions are Arabic and plain.

## 12. Frontend definition of done

- [ ] All routes above render with real or seeded Arabic content on mobile and desktop (home, article, category, tag hub indexable & thin, trending, search, static pages, contact form, 404).
- [ ] `<html lang="ar" dir="rtl">` and Arabic admin confirmed.
- [ ] `<html>` carries design CSS variables and data attributes from `design-settings`; all presets/variants render cleanly in RTL; no FOUC/CSP errors.
- [ ] No physical left/right classes in new UI; RTL manual checklist complete.
- [ ] Self-hosted font(s) load; no third-party font/CDN requests.
- [ ] Article page shows visible full breadcrumb, `#` hashtag chips (linked only when tag pages enabled), optional share/reading-time/related per flags, and no view/like counters.
- [ ] Home sections respect flags and the trending mode (pinned, flagged, automatic); `/trending` empty state and noindex behavior work.
- [ ] Playwright smoke tests pass for all routes and flag on/off states in RTL viewport sizes.
- [ ] Core Web Vitals lab check recorded; hero images optimized; no analytics/social third-party requests.
- [ ] No client-side fetch for primary page content; no secrets or tokens in browser bundles.
