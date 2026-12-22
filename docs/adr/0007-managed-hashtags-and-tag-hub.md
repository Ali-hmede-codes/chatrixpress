# ADR-0007: Managed hashtags/keywords with a quality-gated tag hub

- **Status:** Accepted
- **Date:** 18 Dec 2026
- **Decision owners:** Build team (owner request)
- **Supersedes:** the "tags are a simple text list; no tag pages" rule in [`04-data-model.md`](../04-data-model.md) draft and the tag-page exclusion in [ADR-0004](0004-article-urls-id-plus-arabic-slug.md).
- **Related docs:** [`20-hashtags-and-keywords.md`](../20-hashtags-and-keywords.md), [`04-data-model.md`](../04-data-model.md), [`05-permissions.md`](../05-permissions.md), [`08-arabic-search.md`](../08-arabic-search.md), [`21-seo-automation-and-schemas.md`](../21-seo-automation-and-schemas.md)

## Context

The brief originally described article tags as a simple free-text list with no tag pages. The owner now wants a real hashtag/keyword system that can be managed, assigned to articles, displayed as hashtags, used in search, and used as a public topic hub.

Free-text tags create duplicates (`أخبار` vs `اخبار` vs `#أخبار`), no clean slug/URL, no description for SEO, and no way to rename or curate. Public tag pages can also create thin, duplicate content that hurts SEO if every tag is indexed.

## Decision

1. **Collection `tags`** (label "الوسوم والكلمات المفتاحية" / Hashtags & Keywords), no drafts in v1:
   - `title` (Arabic display name without `#`, required, max 60);
   - `slug` (required, unique, indexed, Arabic-first slug from title, max 100; reserved `page`);
   - `key` (hidden, unique, indexed; `normalizeArabic(title)` to block spelling-variant duplicates such as `مدرسة`/`مدرسه` or alef forms);
   - `description` (textarea, optional, max 300; used on the tag page and required for indexability);
   - `aliases` (text hasMany, optional, max 10 × 40 chars; search-only synonyms; not displayed, no pages);
   - timestamps automatic.
   - Admin labels/help Arabic. Duplicate normalized names rejected with an Arabic validation message.
2. **Articles:** replace the text list `tags` with a `relationship` to `tags`, `hasMany`, max 10. The field is labeled "الوسوم (#)" and shows hashtags with `#` in the editor and site. Articles remain the only content type with tags in v1.
3. **Permissions:** `tags` read public; create by any authenticated staff (so authors can add a new tag while tagging if the installed relationship UI allows inline create — verify); update/delete admin only. `key`/`slug` are server-derived for authors; admin can edit title/slug/description/aliases. Authors cannot delete tags. Deleting a tag referenced by any article (main row or version) is blocked with an Arabic message; detach it from articles first. Full matrix in [`05-permissions.md`](../05-permissions.md).
4. **Public display:** article pages show linked hashtag chips (`#اسم الوسم`) in RTL, linking to `/tag/{encodedSlug}`. If the `tagPages` or `tags` feature flag is off, chips are hidden (or shown non-linked when only `tagPages` is off — see [`19-modular-features-and-removal.md`](../19-modular-features-and-removal.md)).
5. **Tag hub `/tag/{slug}`** (feature flag `tagPages`; depends on `tags`):
   - page 1 `/tag/{slug}`; pagination `/tag/{slug}/page/{n}`, 10 published articles per page, newest first;
   - H1 tag title, optional description, visible breadcrumb (Home > tag), article grid, pagination, empty state, child? none (flat taxonomy in v1);
   - **quality gate for indexing:** indexable only when the tag has a non-empty `description` and at least **3 published articles**; otherwise `noindex, follow`, self-canonical, and excluded from `/sitemap.xml`. This avoids thin/duplicate tag pages while still giving users a useful page;
   - not a separate tag index page in v1. No `/tags` directory page.
6. **SEO:** tag pages get automatic metadata, `CollectionPage` + `ItemList` + `BreadcrumbList` JSON-LD (see [`21-seo-automation-and-schemas.md`](../21-seo-automation-and-schemas.md)); `lastmod` optional (use tag `updatedAt`, omit if noisy). Tag names are used in `NewsArticle.keywords`, `article:tag` OG tags, and `news:keywords` (names only, no `#`). Owner addendum (19 Dec 2026): articles also expose an editable `<meta name="keywords">` field defaulting to tag names; tag-based structured/OG/news keywords are unchanged.
7. **Search:** `beforeSync` indexes tag titles and aliases into `tagsNorm` (relationship rows may be IDs; fetch tag titles/aliases if not populated — verify depth). Search tests include a tag-only match and alias match.
8. **Caching/purge:** article publish/unpublish/delete or tag assignment change purges article URL, `/`, category pages, affected tag pages, `/trending` if enabled, and sitemaps. Tag create needs no purge (no public archive until used). Tag update/delete is a rare admin operation: call `purgeEverything()` (covers article pages showing renamed tags and tag URLs), then log; purge failure never blocks save.
9. **Slug changes:** tag URLs have no ID, so changing a tag slug makes the old path 404; the admin must add a Redirects plugin entry from old `/tag/...` to new `/tag/...` (runbook + test). Old path is purged/404 and never serves stale content.
10. **No view/like counts or trending derived from tag usage.** Tag pages are plain listings.

## Consequences

### Positive

- One curated vocabulary; no duplicate spelling variants; search aliases improve discoverability.
- Hashtags are real links and topic hubs, useful for readers and internal linking.
- Quality gate prevents thin tag pages from being indexed; sitemap only contains useful hubs.
- Same Arabic-first slug rules as categories/pages/articles; managed removal via feature flag.

### Negative / risks

- Adds a collection, relation field, search sync changes, tag pages, sitemap/purge targets and tests; schedule impact is recorded in the roadmap.
- Tag title/slug rename affects many pages; using `purgeEverything()` on tag admin edits is coarse but safe and rare.
- Deleting tags blocked while referenced adds an editorial step (intentional data integrity).
- Tag relationship in search plugin `beforeSync` may need an extra fetch; verify performance/arguments at build.
- Tag pages with fewer than 3 articles are noindex; owner must understand that new tags will not be indexed until they have enough content and a description.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep free-text tags, derive pages from normalized text | Duplicates, no curation/aliases/description, costly grouping, renames break URLs. |
| Index every tag page | Thin/duplicate content; can hurt SEO quality signals. |
| Separate collections for hashtags and keywords | Duplicate vocabulary and assignments; one managed concept is simpler. |
| Tag pages with no public hub (chips only) | Owner asked for a system; hub improves internal linking and discovery. |

## Verification required at build

- Unit tests: `key` normalization and duplicate detection; slug rules; tag path builder/parser; indexability helper (description + >= 3 published count); tag metadata/schema builders.
- Integration/permission tests: author create tag allowed, author update/delete denied, admin can manage; delete referenced blocked; duplicate spelling variants rejected; disabled flags behavior; article tags saved/loaded; search tag-only and alias match; purge spies for article tag changes and tag admin edits.
- E2E: chips link to tag page; pagination; noindex meta on thin tag; indexable meta + sitemap entry on qualifying tag; rename requires redirect and old URL 404; no stale cached old tag page.
- Confirm Payload `relationship` inline create UI for authors in installed version; if not available, authors select existing tags and admins create new ones (update docs and test).
