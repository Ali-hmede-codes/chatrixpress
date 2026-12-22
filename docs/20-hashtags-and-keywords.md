# 20 - Hashtags, keywords, and tag pages

**Status:** Decided by [ADR-0007](adr/0007-managed-hashtags-and-tag-hub.md).
**Verify at build:** Payload relationship inline-create UI, relationship query/delete guard syntax, search plugin args for populated relationships, tag-count queries/indexes, and `CollectionPage`/`ItemList` validation.
**Related:** [`04-data-model.md`](04-data-model.md), [`05-permissions.md`](05-permissions.md), [`08-arabic-search.md`](08-arabic-search.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [ADR-0007](adr/0007-managed-hashtags-and-tag-hub.md)

## 1. What the owner gets

- A managed vocabulary of hashtags/keywords in admin ("الوسوم والكلمات المفتاحية"), instead of free-text tags.
- Authors pick existing tags or add a new one while editing an article; admins curate names, slugs, descriptions, aliases, and deletions.
- Articles show `#` hashtag chips linking to an Arabic-first tag hub `/tag/{arabic-slug}`.
- Tag hubs list published articles (newest first, 10 per page), while thin/empty hubs stay `noindex` so they do not hurt SEO.
- Tag names feed search, News sitemap keywords, JSON-LD keywords, and the auto-filled editable meta-keywords field. The explicit `<meta name="keywords">` can be edited per article (owner request; major engines ignore it). Aliases help readers find articles with alternate spellings without creating duplicate tags.
- Tags are managed independently from categories/subcategories (category = primary editorial section; tags = cross-cutting topics/keywords). An article has one category and up to 10 tags.

## 2. Data model

### 2.1 Collection `tags`

Label: "الوسوم" (or "الوسوم والكلمات المفتاحية" in admin). No drafts or versions in v1.

| Field | Type | Required | Index | Notes |
| --- | --- | --- | --- | --- |
| `title` | text | yes | no | Display name without `#`; max 60; Arabic allowed; UI renders `#` before it. |
| `slug` | text, unique | yes | unique | Arabic-first slug from title; max 100; reserved: `page`; auto-generated on create if empty via `slugifyArabic`; create-time collision suffix `-2`, `-3`, ...; after create only admin may edit. |
| `key` | text, unique, hidden | yes | unique | Server-set `normalizeArabic(title)`; blocks duplicates such as `أخبار`/`اخبار`, `مدرسة`/`مدرسه`, trimmed spaces. No client writes. |
| `description` | textarea | no | no | Max 300; shown on the tag page; non-empty description is required for the page to become indexable. |
| `aliases` | text, hasMany | no | no | Max 10 aliases, each max 40 chars; alternate spellings/keywords used only for search indexing; not displayed, no pages; trim/dedupe server-side. |
| `createdAt` / `updatedAt` | auto | auto | no | Payload timestamps. |

Rules:

- Normalize title input: trim, collapse whitespace, strip a leading `#` and surrounding `#` punctuation typed by the editor, max 60; reject empty after cleanup with Arabic message.
- `key = normalizeArabic(title)` (same function as search). If an existing tag has the same `key`, reject save with an Arabic duplicate message and suggest selecting the existing tag. Verify race conditions: unique index on `key` is the final guard; catch DB unique error and return a clean validation error.
- `slug = slugifyArabic(title)` on create. Slug uniqueness is per tag collection; on create collision append `-2`, `-3`, ...; admin can edit slug later with uniqueness validation. Field update access for `slug` is admin-only.
- Aliases are lower/trimmed, no `#`, max 40; optional; dedupe with `normalizeArabic`; keep original display only if needed — they are search-only so store as entered trimmed.
- No drafts: create/publish is immediate (admin or staff-created tag). Public tag pages only show published articles; a tag with 0 published articles still exists but is noindex and empty.

### 2.2 Article field `tags`

- Replace text `hasMany` with `relationship` to `tags`, `hasMany: true`, `maxRows: 10` (or equivalent validation), label "الوسوم (#)".
- UI help: "اكتب الوسم واختره من الاقتراحات إن كان موجودًا، أو اضغط Enter لإضافته وإنشائه إن لم يوجد. يمكن إضافة 10 وسوم كحد أقصى." The field is rendered by the custom `HashtagsField` component (chips + text input + suggestion panel), not Payload's relationship drawer (ADR-0010, ADR-0025).
- Duplicate tag selection rejected; server validates IDs exist; authors can only attach tags (not edit the tag title/slug/description).
- Seed a few starter tags in dev/test only (e.g. `اقتصاد`, `سياسة`, `رياضة`, `تقنية`), never in production seed.

### 2.3 Hooks and integrity

- `beforeValidate`: cleanup title/aliases, set `key`, generate/validate `slug`, reject reserved slug/duplicate key.
- `beforeChange`: prevent changing `key` from client; recompute if title changed (system/admin only); if admin changes title, slug does **not** auto-change once set (avoid surprise URL changes); admin can edit slug explicitly.
- `beforeDelete`: if any article (main row or draft/version data) references this tag, reject with Arabic message "لا يمكن حذف وسم مستخدم في مقالات. أزله من المقالات أولاً." Verify query syntax for hasMany relationships and version tables in installed Payload; if version-table detection is not practical, at minimum block main rows (published/draft) and document residual risk; test.
- `afterChange` / `afterDelete`: no-op purge for create; for update/delete call `purgeEverything()` (rare admin action) and log; never throw into save. (See section 7.)
- Renaming a tag title changes the hashtag text on all articles using it; `purgeEverything()` covers cached article pages, tag pages, home cards, and sitemaps. **Search:** tag changes do not automatically re-sync every article's `search.tagsNorm` because the search plugin syncs per article. When a tag title or aliases change, trigger a targeted re-sync of affected articles' search docs (find articles with the tag and update each, or run admin reindex). Implement a small service `resyncArticlesForTag(tagId)` after tag update; verify the search plugin API at build. If targeted resync is not supported, log the failure and document that an admin runs the full reindex; never fail the tag save. Tests must prove: rename tag → search by new title finds articles, old title no longer matches unless kept as an alias (SRCH-16..18).

## 3. Permissions

| Action | Anonymous | Author | Admin |
| --- | --- | --- | --- |
| Read tags (public API / tag page) | Yes (public tags) | Yes | Yes |
| Create tag | No | Yes (forced valid name/slug/key; no drafts) | Yes |
| Update tag (title/slug/description/aliases) | No | No | Yes |
| Delete tag | No | No | Yes (blocked if referenced) |
| Assign tags to own article | No | Yes (max 10, existing or newly created via the article hashtag input/`/api/hashtags`) | Yes |
| Change tags on another author's article | No | No | Yes |

Field access: `key` is server-read/write only. Authors create tags with an auto-generated slug and cannot edit it; `slug`, `title`, `description`, and `aliases` updates are admin-only. Authors editing articles only assign tags. Authors see the tags collection in admin nav (read/create; edit/delete disabled by access). This is reflected in [`05-permissions.md`](05-permissions.md) and tests PERM-26..PERM-31.

## 4. Admin UX

- Tags nav item label "الوسوم"; list columns: title, slug, description presence, usage count if cheap, updatedAt. Payload list search on title.
- Create form: title (required), slug (auto; admin editable), description, aliases; key hidden. Arabic help text explains `#` not typed, duplicates rejected by spelling, aliases only search.
- Article editor: custom hashtag input with selected-tag chips, a text box, an add button, and a debounced suggestion panel; pressing Enter/comma/«إضافة» calls `POST /api/hashtags`, while choosing a suggestion adds its id directly. The authenticated endpoint resolves an existing tag by normalized key, then by normalized alias, before creating a missing one through normal tag hooks; `GET /api/hashtags?ids=...` resolves selected ids and `GET /api/hashtags?q=...` finds existing title/key/alias matches for suggestions. Blur no longer auto-creates a tag. Limit 10 tags. Authors never get tag edit/delete rights; tag metadata (`slug`, `title`, `description`, `aliases`) remains admin-only and is not shown in the article field.
- Optional custom cell showing `#title`; plain title is acceptable at launch.
- Show usage warning before delete; delete guard error Arabic.
- Tag page indexability hint in admin help: "تظهر صفحة الوسم في نتائج البحث وفهرس الموقع بعد إضافة وصف و3 مقالات منشورة على الأقل."

## 5. Public behavior

### 5.1 Article chips

- If `tags` flag on: render each tag as a chip with `#` + tag title.
- If `tagPages` flag on and tag page exists: chip is an `<a href="/tag/{encodedSlug}">` with a meaningful accessible label (e.g. "وسم: اسم الوسم" or visible `#اسم`).
- If `tagPages` off (but `tags` on): non-linked chips (same visual, no link).
- If `tags` off: no chips rendered.
- Tags appear after the article body and before related articles; RTL wrap, keyboard accessible, visible focus; no `#` duplicates (`##` never displayed).
- Do not show tags in meta description or title tag; use them for keywords/OG/JSON-LD. The per-article meta-keywords field is separate but defaults to tag titles.

### 5.2 Tag page `/tag/{slug}`

Routes (planned, wrappers check `tags` + `tagPages` flags):

- `app/(frontend)/tag/[slug]/page.tsx` (page 1)
- `app/(frontend)/tag/[slug]/page/[page]/page.tsx` (page N ≥ 2; `/page/1` → 308 or 404 to page 1 canonical; invalid page → 404)
- `generateMetadata` from tag and page.

Content:

1. Visible breadcrumb: الرئيسية > {tag title}. Last item not linked.
2. H1: visible `# {title}` (decorative `#` prefix with tag title); add visually hidden "وسم" text if needed for screen readers. Keep exactly one H1.
3. Optional description paragraph.
4. Article grid/cards, 10 per page, published only, newest `publishedAt` first, top-level category label, title, excerpt, date, image (lazy). Include no view/like counts.
5. Pagination with Western digits; page 1 canonical `/tag/{encodedSlug}`; page N canonical self. Page N inherits indexability of page 1; if not indexable → `noindex, follow` on all pages.
6. Empty state: "لا توجد مقالات منشورة تحت هذا الوسم بعد." with links to home/search. Still HTTP 200, canonical self. Noindex because count < 3 and no description.
7. Real tag slug first; if no tag matches, check Redirects plugin entries; then 404. Purge on slug changes is handled via the admin redirect row + `purgeEverything()` on tag update.
8. **Indexability rule (single helper `isTagPageIndexable(tag, publishedCount)`)**: `publishedCount >= 3` AND `description.trim().length > 0`. Else `noindex, follow`. Sitemap includes only indexable tags. Tag page metadata:
   - title: `{tag.title} - {siteName}` (page N adds `- صفحة {N}`);
   - description: `tag.description` if set, else auto fallback "أحدث المقالات والأخبار حول {tag.title} في {siteName}." (for noindex pages a description is still fine);
   - canonical self;
   - OG/Twitter default from helper (fallback default OG image if no tag image);
   - robots index/follow only when indexable.
9. Query: needs tag by slug + count of published articles with tag + page of published articles. Use one count query and one list query, not N+1; verify Payload relationship `where` + access. Sort `-publishedAt`. Use `overrideAccess: false`. Index on the articles↔tags relationship table (Payload creates relation indexes; verify and add compound index if needed after `EXPLAIN`). Cache at Cloudflare like other public pages (300s edge + purge).
10. JSON-LD: `CollectionPage` + `ItemList` + `BreadcrumbList`; see [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md).

### 5.3 Trending interaction

No trend calculation from tag usage or views. Tag pages never show "trending" based on counts.

## 6. Search integration

Update [`08-arabic-search.md`](08-arabic-search.md) (summary):

- `beforeSync` builds `tagsNorm` from tag `title`s + `aliases` (not raw IDs). If the search plugin passes `originalDoc.tags` as IDs or not deeply populated, fetch tags by ID inside `beforeSync` (verify async support at build) or store tag titles at sync time from an extra query. Add test.
- `searchOverrides` fields unchanged except `tagsNorm` semantics.
- Priority is `featured ? 10 : trending ? 5 : 1` (editorial flags only; breaking does not add a priority tier).
- Search by tag only works through `tagsNorm`; no search on `key`/slug (not needed).
- When a tag is renamed or aliases change, resync affected articles (section 2.3) or run full admin reindex; test SRCH-16..SRCH-18.
- `search` collection does not index tags as separate docs; only articles.

## 7. Caching and purge

| Change | Purge |
| --- | --- |
| Tag created | Nothing (no public hub until used; noindex anyway). |
| Article tag assignment changes (published article) | Article URL (old+new slug if any), `/`, category + ancestors, affected old and new tag page URLs, `/trending` if enabled, sitemaps. Draft/pending saves purge nothing. |
| Article publish/unpublish/delete with tags | Same as article publish/unpublish/delete plus tag pages for each tag on the article (old and new state for unpublish/delete/tag change). |
| Tag title/slug/description/aliases update | `purgeEverything()` (covers all article pages, tag pages, home, sitemaps); resync search as above. |
| Tag delete (unreferenced only) | `purgeEverything()` or tag URL + sitemaps; use purgeEverything for simplicity. |
| `tags`/`tagPages` flag toggled | `purgeEverything()` via feature-flags hook (see doc 19). |

Never purge on draft-only saves; tag page URLs use encoded canonical paths. Thin tag pages are still cached normally as public HTML (300s edge TTL); their `noindex, follow` meta is in the cached HTML, and the page is excluded from the sitemap. When a tag becomes indexable after an article publish, the publish purge includes the tag page + sitemap, so the cached noindex HTML is replaced.

## 8. Tests

### Unit

| Area | Cases |
| --- | --- |
| Tag key/title cleanup | trim, collapse spaces, strip leading `#`, empty reject, max 60; `key` equals `normalizeArabic(title)`; duplicates (`أخبار`/`اخبار`, `مدرسة`/`مدرسه`, extra spaces) equal. |
| Tag slug | Arabic title → Arabic slug; duplicate slug suffix/validation; reserved `page`; max length; empty fallback. |
| URL helpers | `/tag/{encodedSlug}`, page N, page 1 canonical, parsing invalid page/slug, encoding round-trip. |
| Indexability | 0/1/2 articles + description → false; 3 articles no description → false; 3 + description → true; description whitespace-only → false. |
| Aliases | cleanup/dedupe/max 10/max 40; normalize for search. |

### Integration/permission (real app + PostgreSQL, HTTP for permissions)

| ID | Setup / action | Expect |
| --- | --- | --- |
| TAG-01 | Author creates tag via REST with valid title | 201; slug/key set; visible in public article tags. |
| TAG-02 | Author creates tag with same `key` as existing (`إخبار` vs `اخبار`) | 400/422 validation; no duplicate row. |
| TAG-03 | Author PATCH/DELETE existing tag | 403/404. |
| TAG-04 | Admin updates tag title/slug/description/aliases | 200; purgeEverything spy; search resynced (SRCH-18). |
| TAG-05 | Admin deletes tag referenced by published or draft article | rejected 400/422; tag remains; article relation intact. |
| TAG-06 | Admin deletes unreferenced tag | 200; purge spy. |
| TAG-07 | Author creates article with 11 tags / duplicate IDs / nonexistent ID | validation rejects or trims to 10; duplicates removed; invalid ID rejected. |
| TAG-08 | Anonymous GET `/api/tags` and `/api/articles` | public tags / published articles only; no drafts. |
| TAG-09 | Admin sets article tags then publishes | tag pages purged (old/new tags), article/home/sitemaps purged, search tagsNorm contains titles+aliases. |
| TAG-10 | Published article tag removed then admin publishes | old tag page + article + home + sitemaps purged; old tag page count/list updated. |
| TAG-11 | Author edits published article tags (pending draft) | no purge; live tag pages unchanged until admin publish. |
| TAG-12 | Flags `tags`/`tagPages` off | `/tag/...` 404, chips hidden/non-linked, sitemap/schema omitted, purgeEverything spy, data survives re-enable. |
| TAG-13 | Tag slug change with Redirects row old→new | old `/tag/old` returns 308/307 to `/tag/new`; new page 200/empty; old cached page not served after purge. |

### E2E/SEO

- Article chips render linked `#` with correct encoded href; tag page renders breadcrumb, H1, description, grid, pagination; RTL scroll/focus; no console errors.
- Thin tag page `<meta name="robots" content="noindex, follow">`; not in sitemap. Qualifying tag page indexable; in sitemap; JSON-LD graph validates (Schema Markup Validator/Rich Results where applicable).
- Tag page cache HIT on second request and purge freshness after publish/tag edit.
- Search by tag title and by alias returns article.

## 9. Removal and verification notes

- **Soft off:** flags `tagPages` then `tags`. Article chips disappear; tag pages 404; sitemap/schema omit; data preserved.
- **Hard remove:** per [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md) section 6: remove tag route wrappers, sitemap/schema providers, search `tagsNorm` field + `beforeSync` mapping, `articles.tags` field and `tags` collection, then migration dropping relation table and tags table; reindex search; remove flags/validation; purge everything; update docs/tests. Backups first.
- **Verify at build:** Payload relationship inline create for authors; `beforeDelete` reference check across main/versions; tag resync mechanism with Search plugin; relationship query performance for tag listing with `overrideAccess: false`; reserved slug validation for tags; Arabic slug encoding in `/tag/...`; `ItemList`/`CollectionPage` rendering.
