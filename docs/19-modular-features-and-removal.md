# 19 - Modular features, flags, and removal

**Status:** Decided by [ADR-0006](adr/0006-modular-features-and-flags.md).
**Goal:** every feature lives in one place, can be turned off safely from admin, and can be removed with a known checklist instead of hunting through the app.
**Related:** [`02-architecture.md`](02-architecture.md), [`04-data-model.md`](04-data-model.md), [`05-permissions.md`](05-permissions.md), [`16-feature-addition-playbook.md`](16-feature-addition-playbook.md), [`17-checklists.md`](17-checklists.md).

## 1. Principles

- **One feature = one vertical slice.** Collections/fields, globals, access/hooks, helpers, components, routes, blocks, tests, and notes live together under `src/features/<key>/`.
- **Static typed registry, no magic loader.** `src/features/registry.ts` explicitly imports modules and builds slots. If it is not in the registry, it is not active.
- **Shared code never imports optional feature UI.** Shared code (`src/lib`, `src/access`, `src/hooks`, `src/components/ui`) stays feature-neutral. Optional modules plug into explicit slots.
- **Flags are product switches, not security.** Role checks, author draft-only guard, and collection access always apply. Never hide private data behind a flag.
- **Flags do not change the database schema.** Payload config is built at startup. Collections/fields for optional modules stay in the schema even when a module is disabled; disabling hides public routes/UI and stops new public writes, but keeps data for re-enabling. Hard removal requires a migration.
- **Core platform is not toggleable:** articles, users/auth/roles, permissions, media, categories, pages, header/footer/site-settings, redirects, SEO metadata/schema/sitemaps/robots, scheduled publishing, Cloudflare purge, backups.

## 2. Module contract

Planned layout (names follow the template where it differs):

```text
src/features/
  registry.ts                  # modules + slots, single assembly point
  types.ts                     # FeatureManifest, slot types
  tags/
    manifest.ts
    collections/Tags.ts
    fields/articleTags.ts
    lib/key.ts, indexability.ts, urls.ts
    hooks/...
    components/TagChips.tsx
    routes: app/(frontend)/tag/... (files imported by registry notes; see below)
    tests/...
    REMOVAL.md
  trending/
    manifest.ts
    fields.ts
    lib/trending.ts
    components/TrendingSection.tsx, TrendingList.tsx
    tests/...
    REMOVAL.md
  ...
```

Route files must exist under `src/app/(frontend)/...` because Next.js App Router discovers routes by file path. Each route file is a 5-15 line wrapper that checks the module flag and delegates to the feature module. Removing a module deletes those wrapper files too (the manifest lists them). Next.js route handlers for sitemap/robots/schema call registry slot providers.

`manifest.ts` shape (exact field names are ours; keep it small):

```ts
export const tagsFeature: FeatureManifest = {
  key: 'tags',
  title: 'الوسوم والكلمات المفتاحية',
  flag: 'tags',                 // key in feature-flags global; null for core
  dependsOn: [],
  collections: ['tags'],        // documentation/removal hint, schema is registered explicitly
  adminNav: [{ collection: 'tags', label: 'الوسوم' }],
  slots: {
    articleExtras: ['TagChips'],
    articleFields: ['tags'],
    sitemapProviders: [],       // tagPages module adds the tag sitemap provider
    schemaProviders: ['tagPageGraph'],
  },
  routes: ['/tag/[slug]', '/tag/[slug]/page/[page]'],
  removal: 'docs/19-modular-features-and-removal.md#tags',
};
```

Slots (assembled once in `src/features/registry.ts`):

| Slot | Used by | Rule |
| --- | --- | --- |
| `articleFields` | tags, trending, article type | Payload field configs appended to `articles.fields`; schema exists even if disabled. |
| `articleExtras` | tag chips, reading time, share buttons, trending badge, related articles | Server components; each checks its flag before rendering. |
| `homepageSections` | trending, category sections | Ordered render list in `HomeSections.tsx`; disabled/empty sections return `null`. Breaking markers render inside the top ticker, not as a separate section. |
| `pageBlocks` | content, media, form block | Block renderer map; block modules register by block slug. |
| `sitemapProviders` | articles, categories, pages, tag pages, trending | Each provider returns `{ url, lastmod? }` or `null` when flag off; sitemap handler merges. |
| `schemaProviders` | Organization/WebSite, article, collection pages, breadcrumbs | Each returns JSON-LD graph nodes; merged into one `@graph` per page (see [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md)). |
| `purgeContributors` | article, category, page, tags, homepage/design/flags | Pure functions `(change) => string[]` or `purgeEverything`; tests spy on them. |
| `adminNav` / admin components | collection visibility, SEO preview, checklist | Admin-only; flags do not remove fields from the schema. |

Rules: no circular imports between modules; modules may import shared infrastructure and public helper functions from another module only through its `lib` (documented). No optional module reads another module's Payload collection directly unless it is listed in `dependsOn`.

## 3. Feature flags

Global `feature-flags` (public read, admin-only update; labels Arabic). It stores one checkbox per optional flag. Defaults are in code and seeded by migration/global defaults. The server reads flags through `getFeatureFlags()` (request-memoized; Local API with `overrideAccess: false`), never from client-provided values.

| Flag key | Default | Module | Depends on | What turning it OFF does | Data/admin when off |
| --- | --- | --- | --- | --- | --- |
| `search` | `true` | Search | - | `/search` returns 404; header search button hidden; public search links removed; old search pages purged. Search index tables remain. | Admin search collection still exists (admin-only). |
| `contactForm` | `true` | Contact form | - | Form block renders nothing; public submission server action/endpoint rejects with 404/403; contact page shows a neutral "form unavailable" message if it still has a form block. | Forms/submissions preserved and admin-visible. |
| `tags` | `true` | Hashtags/keywords | - | Hashtag chips hidden on public site; tag pages return 404; public `tags` REST read remains governed by normal access rules (public tag data is not sensitive; see section 4). | Tags admin and article relation preserved. |
| `tagPages` | `true` | Public tag hub | `tags` | `/tag/...` routes return 404; hashtag chips stay visible but non-linked; tag pages purged and omitted from sitemap/schema. | Tag data preserved. |
| `breaking` | `true` | Breaking markers | - | "عاجل" markers and highlight hidden in the homepage ticker; homepage ignores breaking flags; breaking queries skipped. | Article `breaking` field preserved (admin-only). |
| `trending` | `true` | Trending (manual and automatic) | - | Homepage trending section hidden; `/trending` returns 404; trending list not rendered. | `trending`/`trendingUntil` fields and homepage list preserved. |
| `trendingPage` | `true` | `/trending` page | `trending` | `/trending` returns 404; omitted from sitemap; homepage trending section still works. | Same. |
| `relatedArticles` | `true` | Related articles | - | Related articles block hidden; related queries skipped. Related articles are fully automatic and no manual field is used. | Legacy `relatedArticles` field and data preserved (hidden, not writable). |
| `shareButtons` | `true` | Article share links/copy | - | Share row hidden; no share code rendered. | n/a |
| `readingTime` | `true` | Reading time | - | Reading-time line hidden; helper stays for tests/feature re-enable. | n/a |
| `stories` | `true` | Stories | - | Homepage row and menu links hidden; `/stories` returns 404 and leaves the sitemap. | Stories preserved and still editable in the admin. |

Dependency hook on `feature-flags` save: reject enabling `tagPages` while `tags` is off; reject enabling `trendingPage` while `trending` is off; reject disabling `tags` while `tagPages` is on; reject disabling `trending` while `trendingPage` is on. Messages Arabic and specific ("عطّل صفحات الوسوم أولاً...").

## 4. Behavior when a flag is turned off

Server-side, not CSS-only:

1. **Public routes** check the flag before any query; disabled → `notFound()` (HTTP 404, Arabic page, not cached as 200).
2. **Public writes** for disabled modules are rejected at the server action/route wrapper (contact form). The contact form submission must be a server action or app route wrapper that checks the flag before creating a `form-submission`; do not rely only on hiding the form.
3. **Rendering:** slots return `null`; links to disabled routes are not emitted; blocks skip rendering; sitemaps and schema providers omit disabled modules; pagination/tag/trending routes are removed from sitemap.
4. **REST/API:** collection access rules do not change with flags (flags are not authorization). Public `tags`/`search` REST endpoints may still return the same public data when their public surface is off; this is acceptable because the data is already public and not sensitive. If an owner wants no public API exposure when a module is off, add a request-memoized flag check to that collection's read access as a separate, tested task; never use a flag as the only guard for private data. Contact form submissions are public-write only through the gated server action; verify the plugin endpoint is not directly exposed for create or is rate-limited/validated (see [`04-data-model.md`](04-data-model.md) section 10.3).
5. **Hook side effects:** purge contributors skip disabled module targets; article changes still purge the article/home/category/sitemaps. Toggling any flag calls `purgeEverything()` (and logs failures, never throws). `/sitemap.xml` and `/news-sitemap.xml` are included in purge-all.
6. **Admin:** modules stay editable for admins; fields remain in schema so no data loss. Admin sees a help notice on flagged globals ("هذه الميزة متوقفة حالياً...") if practical; not a launch blocker. Authors keep existing field visibility; full hiding/removal is the hard-removal path.
7. **Cache:** since disabled routes return 404, stale cached 200 pages at `/tag/...` or `/trending` must be purged by the `purgeEverything()` call on flag save. Tests must warm the cache, disable, purge, confirm 404.
8. **No security reliance:** never store secrets or private content in flagged collections; flags do not replace access control or tests.

## 5. Adding a feature (short form)

1. Create `src/features/<key>/` with manifest, code, tests, and `REMOVAL.md`.
2. Add schema via Payload collection/field/global registration + migration if needed; use additive migration order.
3. Register in `src/features/registry.ts` (flag default in `feature-flags` if optional).
4. Add route wrapper file(s) if the feature has pages; check flag first.
5. Add slots (homepage section, block, sitemap/schema/purge provider, admin nav).
6. Add access rules and update [`05-permissions.md`](05-permissions.md) if roles are affected.
7. Add tests: unit, integration/permission (HTTP), flag off, purge spy, sitemap/schema; add Playwright flow if UI.
8. Update docs, research log, checklists, and the feature map below.

Full process: [`16-feature-addition-playbook.md`](16-feature-addition-playbook.md).

## 6. Removing a feature (contract)

**Soft removal (minutes, no deploy):** turn the flag off in admin. Flag save purges everything. Verify public routes 404, slots hidden, sitemap/schema omitted, data still in admin. Use this first for incidents or launch deferrals.

**Hard removal (code + schema, tested task):**

- [ ] Disable the flag and confirm no dependencies (other modules' `dependsOn`, sitemap/schema/purge slots, article fields, search `beforeSync`, admin nav).
- [ ] Remove registry entry and imports; delete the `src/features/<key>/` folder and its route wrapper files; remove route links from header/footer/homepage defaults.
- [ ] Remove Payload collection/field/block/global registration; remove access/hook imports; remove plugin config for that collection.
- [ ] Generate and review a migration dropping only that feature's tables/columns/relationship rows; back up first (pre-deploy dump + recent restic snapshot); test on production-like copy; deploy migration with the new image.
- [ ] Remove flag from `feature-flags` global and update defaults; remove validation dependencies.
- [ ] Remove search index fields or reindex if search mapping changes (e.g. tagsNorm); remove tag pages from sitemap.
- [ ] Update Cloudflare rules/robots only if paths change; purge everything after deploy.
- [ ] Delete/rewrite tests that referenced the feature; add a regression test that removed routes 404 and removed columns/tables are gone; update docs, research log, checklists, and `REMOVAL.md` notes.
- [ ] Verify backup/restore still works on the new schema; restore drill must be re-run after a schema-removal migration.

**Never** hard-remove by only deleting code while leaving schema/tables in production without a migration plan; **never** drop data without a verified backup and owner awareness.

## 7. Initial module map

| Module / feature | Flag | Owns | Public surface | Hard-removal notes |
| --- | --- | --- | --- | --- |
| Articles core | core | `articles` collection, article page, drafts, permissions, preview | `/article/{id}/{slug}`, home/category cards | Core: do not remove. |
| Search | `search` | search plugin config, normalization, `/search` page | `/search` | Remove plugin + search collection migration + reindex not needed after drop. |
| Hashtags/keywords | `tags` | `tags` collection, article `tags` relation, chips, search tagsNorm, news keywords/schema keywords | article chips (linked if `tagPages`) | See [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md); migration drops relation/tags table; remove tagsNorm from search. |
| Tag hub | `tagPages` | `/tag/[slug]` routes, tag sitemap/schema provider | `/tag/{slug}` | Delete route wrappers; remove sitemap/schema providers; no schema drop (tag data stays if `tags` remains). |
| Breaking | `breaking` | homepage ticker markers, badge, `breaking` field | ticker markers | Hide field (migration) if `breaking` removed. | 
| Trending | `trending` | `trending`/`trendingUntil` fields, home section, badge, helper | home section, `/trending` | Migration drops two columns; remove homepage fields. |
| Trending page | `trendingPage` | `/trending` route, sitemap provider | `/trending` | Delete route wrapper; remove sitemap entry. |
| Related articles | `relatedArticles` | automatic related helper (same category/shared tags), related block | article bottom | Drop the legacy relation field in a later migration after backup; remove the helper/block/flag. |
| Contact form | `contactForm` | contact form seed/config, form block renderer, submission gate | `/contact` form | Keep the contact page; remove the form block renderer/submission gate and archive or delete forms/submissions only with owner approval and backup. |
| Design settings | core (admin settings) | `design-settings` global, presets, CSS vars | whole site styling | Remove global (migration) and fall back to default preset in code; see [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md). |
| Share buttons | `shareButtons` | share row/copy button | article share row | Remove component; no schema. |
| Reading time | `readingTime` | reading-time helper/line | article meta | Remove component/helper; no schema. |
| Webhooks | none (on/off per webhook) | `src/features/webhooks/` | article and breaking-news save hooks, job tasks, admin panel | See `REMOVAL.md`; drops `webhooks` and `webhook_deliveries` |
| News brief | none (switch in its settings) | `src/features/news-brief/`, `news-brief` global | homepage section, job task, webhook event | See `REMOVAL.md`; drops the settings and all saved briefs |
| Stories | `stories` | `src/features/stories/`, `stories` collection, `homepage.showStories` | homepage row, `/stories` | See `REMOVAL.md`; drops all stories, keeps their media |
| Ads | none (switch in the ad settings) | `src/features/ads/`, `monetization` global | 12 places on `/` and article pages, `/ads.txt` | See `REMOVAL.md`; drops the ads, picture and settings tables |
| Pages layout blocks | core | `pages.layout` blocks content/media/form | static pages | Remove a block = registry/block config change + migration if data; form block requires `contactForm` flag. |
| Homepage sections/designs | core | `homepage` global, `src/features/homepage-sections/` layout registry/renderer | `/` | Remove a layout = remove its registry key/component; removing the whole selector needs a reviewed migration dropping `layout` + side-category columns/enum after backup (ADR-0011). |
| Homepage top layout | core | `homepage.topLayout`, `src/features/homepage-top/` component/layout registry | `/` | Remove the new top design = remove its option/component; removing the selector needs a reviewed migration dropping `top_layout` + enum after backup; `/` falls back in code (ADR-0012). |
| Quick breaking headlines | core | `breaking-news` global, `src/features/quick-news/` fields/normalizer/hooks | homepage top bar and ticker | Clear/remove rows or hide components; removing the global needs a reviewed migration dropping its tables after backup (ADR-0013, ADR-0014). |
| Feature flags | core (admin settings) | `feature-flags` global, flag reader, dependency validation | public behavior gates | Core admin-only; add/remove flags through doc 19 + migration when hard-removing a module. |

## 8. Tests and guardrails

- **Registry test:** each module has unique key, valid `dependsOn`, documented removal, and any referenced route wrapper file exists; slot providers return expected shapes.
- **Flag tests:** for each flag: default seeded correctly; disabled route 404; disabled slot/sitemap/schema absent; disabled contact submission rejected; flag-change purgeEverything spy; toggle off→on preserves data; author cannot update flags; anonymous cannot read admin-only flag mutation.
- **Dependency tests:** invalid flag combinations rejected by HTTP update test; valid order works.
- **Removal dry-run (optional in dev):** a test migration or script check confirms removed module tables/columns are gone after a hard removal; never run on production without backup.
- **Caching:** warming `/tag/...` or `/trending` then disabling the flag must purge and yield 404, not stale cached 200.
- **No security flags:** access tests still pass with all flags off (permissions unaffected; public reads still published-only).
- **Performance:** reading flags is request-memoized; no per-component global fetch or N+1; measure on cache-miss renders.

## 9. Verification queue

- Payload 3.97 global/collection access and save hooks for `feature-flags`; field keys/labels.
- Server-side flag reader caching (`cache()`/req.context) from server components, route handlers, hooks; confirm no recursion reading `feature-flags`.
- Next route wrapper removal and 404 behavior behind Cloudflare purge-all.
- Confirm admin UI for flagged globals/fields can show a disabled notice without schema changes (custom component optional).
- Regression test that `/sitemap.xml` and `/news-sitemap.xml` omit disabled modules and are purged on flag change.
