# ADR-0006: Feature modules, safe flags, and a removal contract

- **Status:** Accepted
- **Date:** 18 Dec 2026
- **Decision owners:** Build team (owner request)
- **Supersedes:** the "no feature-flag framework" statement in [`16-feature-addition-playbook.md`](../16-feature-addition-playbook.md) section 9.
- **Related docs:** [`19-modular-features-and-removal.md`](../19-modular-features-and-removal.md), [`04-data-model.md`](../04-data-model.md), [`02-architecture.md`](../02-architecture.md), [`05-permissions.md`](../05-permissions.md)

## Context

The owner wants every website feature to be easy to add and easy to remove. A monolithic build where homepage, tags, contact form, search, trending, design and SEO are wired into shared files makes removal risky: stale routes, sitemap entries, cache targets, admin fields, and migrations remain behind.

At the same time, runtime "feature flags" can become a security anti-pattern or a source of schema drift if they change database columns at runtime. Payload builds its schema/config at startup, so a database flag cannot add or remove collections/fields dynamically without unsafe magic.

## Decision

1. **Code is organized as feature modules** under `src/features/<module>/`. Each module owns its collections/fields (or registration function), globals, access/hooks, server helpers, components, routes (via a route manifest or imported route files), page blocks, admin slots, tests, and a small `manifest.ts`. A typed static registry `src/features/registry.ts` lists modules and slots. No dynamic plugin loader, no microservices.
2. **Vertical slices, not a big shared "misc" folder.** Shared infrastructure stays in `src/lib`, `src/access`, `src/hooks`, `src/components/ui`. A feature imports shared code; shared code does not import optional feature UI directly. Slots (homepage sections, article extras, page blocks, sitemap providers, schema nodes, purge contributors) are assembled in one place from the registry.
3. **Runtime product flags in a `feature-flags` global** (public read, admin update only) for optional modules. `feature-flags` stores one checkbox per flag. Changing flags is not a schema migration and never deletes data.
4. **Flags gate public behavior, not security:**
   - disabled module routes return 404 (`notFound()`) and are not linked in header/footer/cards;
   - homepage/article/page slots and blocks for a disabled module are not rendered;
   - sitemap providers skip disabled modules (`/trending`, tag pages);
   - public search/contact endpoint wrappers/server actions reject requests for disabled modules;
   - cached pages are purged with `purgeEverything()` when any flag changes (rare admin action);
   - admin fields/collections for a disabled module remain in the schema and remain editable by admins so content is preserved; if a module is removed for good, follow the removal contract (code + migration). Authors see the existing fields; do not rely on flags for access control.
5. **Core platform is not toggleable:** articles, auth/roles, permissions, media, categories, pages, header/footer/site-settings, redirects, SEO metadata/schema/sitemaps/robots, scheduled publishing, Cloudflare purge, backups. Optional flags in v1: `search`, `contactForm`, `tags`, `tagPages` (requires `tags`), `breaking`, `trending`, `trendingPage` (requires `trending`), `relatedArticles`, `shareButtons`, `readingTime`. Defaults are all `true` unless noted in the flag docs.
6. **Dependency validation:** `tagPages` requires `tags`; `trendingPage` requires `trending`. Save hook rejects enabling a child while its parent is disabled, and rejects disabling a parent while a child is enabled (Arabic validation message). Exact field keys and boolean shapes verified at build.
7. **Bi-directional contract:**
   - **Adding a feature:** create module folder + manifest, register in registry, add schema migration if needed, add slot registrations, flag (if optional), tests, docs, and removal notes. Use [`16-feature-addition-playbook.md`](../16-feature-addition-playbook.md) and [`templates/task.md`](../templates/task.md).
   - **Removing a feature:** disable via flag first (soft removal); then delete module folder, registry entry, imports/blocks/routes, admin labels, tests, docs; add a migration dropping its tables/columns/relationship rows; purge everything; update sitemap/robots/cache docs. The removal checklist is in [`19-modular-features-and-removal.md`](../19-modular-features-and-removal.md).
8. **Toggle tests:** for every flag, automated tests cover enabled vs disabled (route 404, slot/sitemap omission, flag-change purge call) plus schema-preservation test (data survives off→on). No flag may be used to hide security data or bypass access checks.

## Consequences

### Positive

- Features can be turned off quickly without deleting data or redeploying.
- Full removal has a known list of touchpoints and a migration path; no mystery "where is this rendered?" searches.
- Homepage, article extras, page blocks, sitemap, schema, and purge contributions stay decoupled.
- New design/editorial modules follow the same pattern as tags, trending, and search.

### Negative / risks

- Every module registration adds indirection; the registry must stay small and typed, with tests that ensure every module has a manifest and removal note.
- Flags do not remove admin fields; schema cleanup requires a migration and a deploy. That is intentional.
- More test combinations; keep flags limited to the listed optional modules and test enabled/disabled pairs, not all 2^n combinations.
- A disabled module must not leave cached HTML or sitemap entries; flag save must purge everything and tests must spy on purge calls.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| No flags, env switches only | Changing a feature requires a rebuild/restart; not owner-friendly; env grows; still no removal contract. |
| Runtime schema switching from DB flags | Schema/migration drift; Payload config is built at startup; dangerous. |
| Dynamic plugin loader/marketplace | Overkill for a scope-controlled v1 product; harder to type/test; hidden coupling. |
| Removing code only, no flags | Slower safe rollback and no quick off-switch during launch. |

## Verification required at build

- Registry unit test: every module manifest has unique key, required metadata, and documented removal steps; dependency rules validated.
- For each optional flag: enabled route/slot renders; disabled route returns 404, nav/sitemap/schema omit it, flag save triggers purge-everything spy, and data persists when re-enabled.
- Admin update of `feature-flags` allowed for admin only; author/public update denied by HTTP test.
- Confirm the server-side flag reader works in server components, route handlers, and hooks without recursion (reads `feature-flags` with `overrideAccess: false` and request-level caching).
