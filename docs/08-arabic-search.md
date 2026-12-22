# 08 - Arabic search

**Status:** Decided.
**Related:** [`04-data-model.md`](04-data-model.md), [`05-permissions.md`](05-permissions.md), [`06-frontend-blueprint.md`](06-frontend-blueprint.md), [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md), [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md), [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md).

## 1. Goal

Readers can find published articles even when they type a different but common Arabic spelling. Search ignores diacritics and tatweel. It runs entirely on our PostgreSQL-backed Payload `search` collection, with no external search service and no Redis.

Required equivalences from the brief:

| Reader types / article has | Must match |
| --- | --- |
| `أخبار`, `اخبار`, `إخبار`, `آخبار`, `ٱخبار` | all alef forms treated the same |
| `مدرسة` / `مدرسه` | ة and ه treated the same |
| `مصرى` / `مصري` | ى and ي treated the same |
| `مُدَرِّس` / `مدرس` | diacritics ignored |
| `مـــدرس` / `مدرس` | tatweel ignored |
| `١٢٣` / `123` | Arabic-Indic digits treated like Western digits |
| `NATO` / `nato` | Latin case folded |

## 2. Normalization function (single source of truth)

Implement `normalizeArabic(input: string): string` in `src/lib/arabic.ts`. The **same function** is applied when indexing and when parsing the reader's query. Never duplicate the logic.

Algorithm (exact order; adjust only with tests):

1. Convert input to string; Unicode normalize with `NFKC` (converts Arabic presentation forms to base letters; verify it does not harm any needed characters).
2. Remove zero-width and bidi control characters: `U+200B`-`U+200F`, `U+202A`-`U+202E`, `U+2060`-`U+206F`, `U+FEFF`, `U+00AD`.
3. Remove Arabic diacritics/tashkeel and Quranic annotation marks:
   - `U+0610`-`U+061A`
   - `U+064B`-`U+065F`
   - `U+0670`
   - `U+06D6`-`U+06ED`
4. Remove tatweel `U+0640`.
5. Normalize alef forms: `أ` (`U+0623`), `إ` (`U+0625`), `آ` (`U+0622`), `ٱ` (`U+0671`) → `ا` (`U+0627`).
6. Normalize taa marbuta `ة` (`U+0629`) → `ه` (`U+0647`).
7. Normalize alef maqsura `ى` (`U+0649`) → `ي` (`U+064A`).
8. Convert Arabic-Indic digits `٠-٩` (`U+0660`-`U+0669`) and Extended Arabic-Indic `۰-۹` (`U+06F0`-`U+06F9`) → `0-9`.
9. Lowercase Latin letters (`toLocaleLowerCase('en')` or `toLowerCase()`; verify no Turkish-locale surprises in Node).
10. Replace every character that is not a Unicode letter or number (`\p{L}` or `\p{N}` with `/u`) with a single space.
11. Collapse whitespace to single spaces and trim.

Do **not** normalize `ؤ`/`ئ` to `و`/`ي`, and do not strip hamza from `ء` in this version. Those go beyond the brief and can merge unrelated words. Record any future normalization addition in this doc and in test data.

### Examples

| Input | Normalized |
| --- | --- |
| `أَخْبَارُ الْعَالَم` | `اخبار العالم` |
| `إخبار` | `اخبار` |
| `مدرسة` | `مدرسه` |
| `مدرسه` | `مدرسه` |
| `مصرى` | `مصري` |
| `مـــدرس` | `مدرس` |
| `١٢٣` | `123` |
| `NATO 2026` | `nato 2026` |
| `  صحة   الطفل! ` | `صحه الطفل` |

## 3. Tokens and query limits

- `normalizeArabic` the raw query.
- Split on spaces; drop empty strings; de-duplicate tokens.
- Maximum **8 tokens**, each max 40 characters. If more than 8 tokens are supplied, ignore the extras (or keep first 8) and record this in tests.
- Query raw length cap: 100 characters before normalization. Longer input is truncated or rejected with an Arabic validation message. Default: trim to 100.
- Empty normalized query → show the prompt/empty state, not all articles.
- Punctuation is removed by normalization, so SQL wildcard characters `%` and `_` never reach the `LIKE` patterns. Still treat tokens as plain text, not patterns, in code.

## 4. Index design (search collection)

Use `@payloadcms/plugin-search`:

```ts
searchPlugin({
  collections: ['articles'],
  syncDrafts: false,
  deleteDrafts: true,
  defaultPriorities: {
    articles: ({ doc }) => (doc.featured ? 10 : doc.trending ? 5 : 1),
  },
  searchOverrides: {
    fields: ({ defaultFields }) => [
      ...defaultFields,
      { name: 'titleNorm', type: 'text', index: true },
      { name: 'excerptNorm', type: 'text', index: true },
      { name: 'contentNorm', type: 'text', index: true },
      { name: 'tagsNorm', type: 'text', index: true },
      { name: 'publishedAt', type: 'date', index: true },
      { name: 'categoryTitle', type: 'text' },
    ],
  },
  beforeSync: async ({ originalDoc, searchDoc, payload }) => {
    // originalDoc.tags is a relationship: IDs or populated tag docs depending on depth.
    const tagDocs = await resolveTagsForSearch(originalDoc.tags, payload);
    const tagText = tagDocs
      .flatMap((tag) => [tag.title, ...(tag.aliases ?? [])])
      .filter(Boolean)
      .join(' ');
    const body = lexicalToPlainText(originalDoc.content);
    return {
      ...searchDoc,
      title: originalDoc.title,
      excerpt: originalDoc.excerpt,
      titleNorm: normalizeArabic(originalDoc.title),
      excerptNorm: normalizeArabic(originalDoc.excerpt),
      contentNorm: normalizeArabic(body),
      tagsNorm: normalizeArabic(tagText),
      publishedAt: originalDoc.publishedAt,
      categoryTitle: originalDoc.category?.title,
      priority: originalDoc.featured ? 10 : originalDoc.trending ? 5 : 1,
    };
  },
})
```

**Verify at build:** exact plugin hook argument shapes (`originalDoc`, `searchDoc`, `payload`/`req`), whether `beforeSync` may be async in 3.97 (if not, fetch/populate tags before the hook or use a pre-sync wrapper), whether `defaultPriorities` receives `doc` or `{ doc }`, the `searchOverrides.fields` signature, and whether `publishedAt`/`categoryTitle` are populated when the relationship is not deeply populated in the hook. If `originalDoc.category` is just an ID, fetch the category title separately or store category ID only and resolve for display from the article. Tags are a **managed relationship** (doc 20): `resolveTagsForSearch` must use tag `title`s **and** `aliases` (joined, normalized), never raw tag IDs or slugs.

Notes:

- Plugin docs state syncing uses `beforeChange` and `afterDelete` hooks on the source collection. Verify that `syncDrafts: false` means draft saves do **not** create/update search records and `deleteDrafts: true` removes the search record on unpublish. If removal does not happen as documented, add an explicit hook and record the fix.
- The plugin's `search` collection default `title`, `excerpt`, `content`, `doc` fields are kept. `contentNorm` stores the full normalized body text; that is needed for body search.
- `lexicalToPlainText` recursively walks Lexical nodes: collect `text` fields, join inline nodes with spaces where needed, turn block boundaries/line breaks into spaces, ignore non-text decoration, cap at a reasonable length (e.g. 20,000 chars) for index size.
- Priority: `featured ? 10 : trending ? 5 : 1` (editorial flags only; never view/like counts). Keep `defaultPriorities` and `beforeSync.priority` identical so reindex and live sync agree.
- Public read on `search` is allowed because only published articles are indexed. Admin manage only. Hide search from authors.
- The search collection can be reindexed from admin (Reindex action) after normalization changes. Reindex is admin-only. Before launch, run a full reindex after seeding/importing content and verify counts equals published articles.
- The `search` feature flag is a public-surface switch only ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)): when off, `/search` returns 404 and the header search button is hidden, but the `search` collection, indexing hooks, and admin reindex remain intact (data preserved, no schema change).
- **Tag metadata changes:** the search plugin syncs per article, so renaming a tag title or editing its aliases does not automatically refresh every referencing article's `tagsNorm`. Tag `afterChange` calls `resyncArticlesForTag(tagId)` (find articles referencing the tag, re-run sync via the plugin's supported API or update search docs' `tagsNorm`) and falls back to logging + documented admin reindex if the plugin API does not allow targeted resync. Tag slugs do not affect search. Tests SRCH-16..18 cover this.

## 5. Query

Server-side only in `/search/page.tsx`. Use Payload Local API with `overrideAccess: false` (public read on search).

```ts
const tokens = tokenizeQuery(q) // normalized, max 8
const where = {
  and: tokens.map((token) => ({
    or: [
      { titleNorm: { like: token } },
      { excerptNorm: { like: token } },
      { contentNorm: { like: token } },
      { tagsNorm: { like: token } },
    ],
  })),
}
const result = await payload.find({
  collection: 'search',
  where,
  sort: ['-priority', '-publishedAt'],
  limit: 10,
  page,
  overrideAccess: false,
})
```

- Verify Payload `like` semantics on PostgreSQL (expected: case-insensitive contains, i.e. `ILIKE '%token%'`). If not, use `contains`/`like` correctly; tests must confirm case-insensitive Latin and Arabic variants.
- AND across tokens, OR across fields. This means all query words must appear somewhere in the article (not necessarily together), which is predictable.
- Do **not** expose raw SQL or build query strings from user input.
- Sort: `-priority` (featured 10, trending 5, other 1), then newest `publishedAt`; ties by ID. No engagement metrics are stored or used.
- **Defense in depth for display:** after getting the search docs, collect the `doc` article IDs in order and query `articles` with public access, `limit: 10`, and `where: { id: { in: ids } }`. Render cards only for articles returned (so a stale search record for an unpublished/deleted article is never shown). Preserve the search order when mapping IDs to docs. If fewer than 10 results remain due to stale records, the page will show fewer; monitor/reindex.
- The plugin's `doc` relation may be a number or populated object depending on depth; handle both.
- Total pages/hits come from the search query. When stale records are filtered out, pagination may have small gaps; acceptable in v1. Reindex after bulk imports.
- `/search` route checks the `search` feature flag first; disabled → 404 before any query.
- **REST route split (19 Dec 2026):** the optional JSON search API lives at `/api/site-search` (same query helpers, `q`/`page` params, no-store). `/api/search` remains Payload's public `search` collection route so admin/collection reads and the reindex endpoint are not shadowed. Both are disallowed by robots.
- Guest reads of the `search` collection are constrained to rows whose `publishedAt` is due; admins see the full index.
- Next 16.5.3 passes dynamic route params percent-encoded for Arabic slug segments; the tag route decodes once with `parseTagSlugParam`/`decodeRouteSegment` before querying (fixed after 404s were reproduced with Arabic tag slugs).

### Why not PostgreSQL Arabic full-text search?

PostgreSQL does not ship an Arabic text-search configuration comparable to its built-in language configs. The plugin's normalized copy plus `LIKE` is simple, has no extra service, and matches the brief's variant requirements deterministically. For a small-to-medium news archive, scanning the search table on cache-miss requests is acceptable. If the archive grows large or search becomes a bottleneck, add `pg_trgm` GIN indexes on normalized columns (measure first; no new service) or evaluate an external engine post-launch.

## 6. Search page behavior (summary)

- Form GET `/search`; input `q`; 10 results per page; page param `page`; invalid page defaults to 1 for search.
- Query string is kept in pagination links; URLSearchParams handles encoding.
- No cache at Cloudflare (`/search` bypass), `noindex, follow`, disallowed in robots. Origin response `Cache-Control: private, no-store` or `no-store`.
- Display original query (React-escaped) and result count with Western digits, e.g. "عرض 10 نتائج من 23".
- Arabic empty states:
  - no query: "اكتب كلمة للبحث في المقالات."
  - no results: "لا توجد نتائج مطابقة. جرّب كلمات أقل أو صيغة مختلفة."
- If the search backend errors, show a generic Arabic error panel and log server-side; do not leak SQL errors.

## 7. Tests

### Unit tests for `normalizeArabic`

| Input A | Input B | Expect equal after normalization |
| --- | --- | --- |
| `أخبار` | `اخبار` | yes |
| `إسلام` | `اسلام` | yes |
| `آثار` | `اثار` | yes |
| `ٱقتصاد` | `اقتصاد` | yes |
| `مدرسة` | `مدرسه` | yes |
| `مصرى` | `مصري` | yes |
| `مُدَرِّس` | `مدرس` | yes |
| `مـــدرس` | `مدرس` | yes |
| `١٢٣` | `123` | yes |
| `NATO` | `nato` | yes |
| `صحة الطفل` | `صحه   الطفل!` | yes |

Also test idempotence (`normalize(normalize(x)) === normalize(x)`), empty/whitespace, only punctuation, zero-width chars, and that `ؤ`/`ئ` are not silently merged.

### Integration tests (real app + DB)

| ID | Setup | Action | Expect |
| --- | --- | --- | --- |
| SRCH-01 | publish article titled `أخبار الاقتصاد` | search `اخبار الاقتصاد` | article found |
| SRCH-02 | publish article with `مدرسة` in body | search `مدرسه` | found |
| SRCH-03 | publish article with `مصرى` in title | search `مصري` | found |
| SRCH-04 | publish article with `مُدَرِّس` | search `مدرس` | found |
| SRCH-05 | publish article with `مـــدرس` | search `مدرس` | found |
| SRCH-06 | article with two words title | query has both + extra token | found only when all tokens match |
| SRCH-07 | draft article | search its title | not found |
| SRCH-08 | published article then unpublished | search its title | not found (search record removed or filtered) |
| SRCH-09 | author edits published article title into pending draft, admin has not published | search new title | not found; old title still finds it (if old title changed) |
| SRCH-10 | admin publishes pending draft | search new title | found; old title no longer matches if removed from content |
| SRCH-11 | deleted article | search title | not found |
| SRCH-12 | query `%` / `_` / `'` / `--` | search safely | no SQL error; normalized empty or matched literally |
| SRCH-13 | 20 matching articles | results | 10 per page, correct count, page 2 works, no duplicates |
| SRCH-14 | search page anonymous | response | 200, noindex meta, `Cache-Control` no-store/private |
| SRCH-15 | admin reindex | action | search docs count equals published articles |
| SRCH-16 | article with managed tag `اقتصاد` and alias `الاقتصاد` | search `اقتصاد` / `الاقتصاد` | article found (tagsNorm built from tag title + aliases, not IDs) |
| SRCH-17 | tag title renamed `اقتصاد` → `مال واقتصاد`, no old alias | search `مال واقتصاد` / old `اقتصاد` | new title finds article; old title no longer matches unless kept as alias; resync ran or documented reindex fallback logged |
| SRCH-18 | tag alias added/removed on admin save | search alias term | matches after resync; removed alias no longer matches; article search doc reflects change |
| SRCH-19 | priority: featured + trending + plain articles, same query | results order | featured first, trending next, plain last; newest `publishedAt` within same priority |
| SRCH-20 | `search` flag off | GET `/search?q=...` | 404; admin search collection/reindex still works; turning flag back on restores `/search` after purge |

### Manual checks

- Search with Arabic keyboard on mobile; IME composition doesn't submit unexpectedly.
- Mixed Arabic/English query, e.g. `ChatGPT أخبار`; token order does not matter.
- Long query > 100 chars and > 8 tokens behaves per limit.
- RTL alignment of the search form and result cards.
- Query result links open canonical article URLs.

## 8. Reindex and operations

- After changing normalization rules, deploy code and run Reindex from the search collection admin (or verify the current plugin reindex command/API). Record time and counts.
- After a bulk import, run reindex and check `search` count vs published articles.
- Monitor: if search misses are common or queries slow, record timings in logs and consider `pg_trgm` indexes. Do not add a search service without an ADR.

## 9. Re-check list

- Payload Search plugin current config keys and hook argument shapes, including async `beforeSync` and relationship population depth for `tags`/`category`.
- Plugin sync behavior for drafts/unpublish/delete in the installed version (test, do not assume).
- Targeted search resync mechanism for tag rename/alias edits (`resyncArticlesForTag`) or verify admin reindex fallback.
- Payload `like` operator behavior on PostgreSQL.
- Reindex UI/command availability.
- `Intl`/Unicode behavior of `NFKC` on Arabic presentation forms in the current Node version.
