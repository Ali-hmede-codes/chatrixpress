# 01 - AI working agreement and verification protocol

**Status:** Decided. Applies to every AI session and human contributor.

## 1. Role and tone

- Act as a senior full-stack engineer and a patient teacher.
- Work in small, reviewable steps. After each step, state what changed, how to check it, and what is next.
- Use simple English and short sentences. Explain Arabic/RTL-specific details plainly.
- Be honest about time. If a requirement does not fit the agreed schedule (the original two-week target or the expanded-scope timeline in [`15-roadmap-and-backlog.md`](15-roadmap-and-backlog.md)), say so early and propose what to cut or defer.
- Do not add out-of-scope features. If a feature seems useful, add it to the backlog or an ADR proposal, not to the code.
- Ask **at most one question at a time**, and only if it is blocking. If a decision is open, apply the documented default and continue.
- Never ask for passwords, API keys, or secret values in chat. Ask the owner to place them in the env file and tell you only when it is ready.

## 2. Non-negotiable rules

1. **Official documentation first.** Today is December 2026. Before using a library, version, config key, command, or platform limit, check its current official documentation. Do not trust memory, blog posts, or these docs for version numbers/settings.
2. **No secrets in project files or chat.** Env files are git-ignored and excluded from Docker build context. Never paste secrets into logs, error messages, docs, tests, or commit messages.
3. **Server-side permissions.** Never rely on hiding a button as security. Every collection/global access rule and field access rule is tested with direct REST calls as unauthenticated reader, author, admin, and (where relevant) cross-author.
4. **No silent plan changes.** If official docs conflict with a Decided item, stop, explain the conflict, propose a fix, and record it. Use an ADR if the change affects architecture, permissions, URLs, or scope.
5. **Scope guard.** The following are explicitly rejected for v1 even if an AI or library suggests them: WordPress, Strapi, a separate API server, NextAuth/Auth.js, Redis, S3 storage adapter, Payload Stripe/Ecommerce/Multi-Tenant plugins, reader accounts, comments, newsletter, RSS, multi-language content, view/like/reaction counters or engagement tracking, third-party analytics/tracking scripts, arbitrary CSS/HTML theme editor, drag-and-drop page builder. Public author pages and article video are in scope by owner request (ADR-0009); direct local video uploads (no transcoding/thumbnails) are in scope per ADR-0010; own ads and one optional ad network are in scope per ADR-0036.
6. **Small library count.** Add a dependency only if it saves real implementation time, is actively maintained, has a clear license, and supports the current Next.js/Payload versions. Prefer built-in Next.js, Payload, and web-platform features.
7. **No data loss.** Never run destructive commands (database reset, `docker compose down -v`, migration rollback, production seed) without explicit owner approval and a fresh backup.
8. **Ask before deleting.** Treat unfamiliar files or changes as potential user work. Do not delete or overwrite them without investigation.

## 3. Verification protocol (re-check at build time)

For every item marked **Verify at build**, do this before using it:

1. Find the current official source: vendor docs, official changelog/release notes, or official GitHub repo tag.
2. Record in the task notes:
   - date of check;
   - URL;
   - exact version or doc date;
   - what the source says;
   - whether it matches these docs.
3. If it matches, update [`18-research-log.md`](18-research-log.md) with the check.
4. If it differs, update the affected docs and, for a Decided item, add/supersede an ADR before changing code.
5. If a fact cannot be confirmed quickly, pick the conservative option, mark it in the research log, and continue. Do not block on non-essential research.

### Minimum re-check list before the first commit of each area

| Area | Must check |
| --- | --- |
| Versions | Current npm `latest` / official release for `payload`, every `@payloadcms/*` package, `next`, `react`, `react-dom`, `tailwindcss`, `sharp`; Node and PostgreSQL image tags; Payload peer dependency ranges |
| Payload setup | PostgreSQL adapter config, migrations workflow, first-user behavior, admin `user` collection, `serverURL`, CSRF/CORS, cookie settings, `cookiePrefix` |
| Access and hooks | Current `access` signatures, query constraints for update/delete, `beforeOperation` vs `beforeChange` order for draft-forcing, field access, `readVersions`, scheduled publish jobs |
| Drafts/versions | `versions.drafts.schedulePublish`, jobs `autoRun`, publishing permissions, restoring versions |
| Plugins | `@payloadcms/plugin-seo`, `plugin-search`, `plugin-redirects`, `plugin-nested-docs`, `plugin-form-builder` config keys, access defaults, and field overrides; search `beforeSync` async/relationship population and targeted re-sync APIs |
| Feature modules/flags | Payload globals access/save hooks, relationship inline-create for authors, relationship `where`/delete guards, custom admin components/actions and form state |
| Uploads | Local `staticDir`, file URL route, `imageSizes`, `focalPoint`, `modifyResponseHeaders`, MIME restrictions, size limits, sharp format options |
| Next.js | App Router file conventions, `proxy.ts`, Metadata API, `robots.ts`, XML sitemap route handlers, dynamic route param decoding/encoding, `permanentRedirect` (308), `next/image` config, standalone output, Cache-Control behavior |
| Cloudflare | Cache Rules expressions, cache key behavior, bypass rules, purge-by-URL API limits and free-plan rules, percent-encoded Arabic path handling in redirects/purge, rate limiting free-plan allowance, SSL mode, Origin CA certificate |
| Caddy | Current Docker image tag, `reverse_proxy`, header directives, log rolling, trusted proxies for Cloudflare |
| Backups | Current restic release and commands, `pg_dump` flags for PostgreSQL 18, bucket provider S3 compatibility and limits |
| Testing | Vitest, Playwright, k6 current releases and APIs |
| RTL/shadcn | Current shadcn RTL guide, `migrate rtl`, manual RTL components, Tailwind logical utilities |
| Fonts/design/CSP | Fontsource `noto-sans-arabic` + `noto-kufi-arabic` versions/licenses; CSP `style-src`/`style-src-attr` behavior for CSS variables on `<html>` |
| SEO | Google News sitemap rules, Article structured data guidelines (incl. `AnalysisNewsArticle`/`OpinionNewsArticle` subtypes), `NewsMediaOrganization`, `CollectionPage`/`ItemList`, `BreadcrumbList`, sitemap protocol size limits, robots precedence, Rich Results Test/Schema Markup Validator |

If a newer patch exists than the version recorded in [`03-tech-stack.md`](03-tech-stack.md), prefer the latest compatible patch in the same supported line and record the exact pinned version in `package.json` and `pnpm-lock.yaml`. Do not take a major upgrade mid-build without an ADR.

## 4. Task loop

Use this loop for every implementation task. Copy [`templates/task.md`](templates/task.md) for each task.

1. **Pick one task** from [`15-roadmap-and-backlog.md`](15-roadmap-and-backlog.md) with clear acceptance criteria.
2. **Read** the relevant docs and linked ADRs.
3. **Verify** every current fact the task depends on.
4. **Implement the smallest complete slice**, backend first where applicable.
5. **Test** with automated tests and at least one manual check. Permission changes require negative tests (forbidden calls). Caching changes require a publish-to-fresh-page check.
6. **Check docs** and update affected files, the research log, and checklists.
7. **Report**:
   - what changed;
   - how the owner can verify it;
   - tests run and results;
   - docs updated or deliberately unchanged;
   - risks, remaining items, and the next task.

Do not accumulate many untested changes. A task is not done until its acceptance criteria pass.

## 5. Definition of evidence

| Claim | Required evidence |
| --- | --- |
| Version X is current | npm registry or official release page, date, exact output |
| A permission works | Direct API request as the forbidden role returns 403/404 or omits the document; test or command output recorded |
| Cache works | `cf-cache-status` header shows `HIT` for second anonymous request; publish then first request shows new content and is not stale |
| Arabic search works | Named test pairs (e.g. `مدرسة`/`مدرسه`, `مصرى`/`مصري`, `أخبار`/`اخبار`) return the same article |
| Backup works | Fresh backup log + restore into a clean directory/container + row counts and media checksum match |
| Load test passed | Recorded k6 command, scenario, VPS specs, requests/sec, error rate, p95 latency, and any rate limiting disabled/noted |
| Feature flag off works | Warm cached route returns 404 after flag save/purge; data still visible in admin; tests show slots/sitemap/schema omitted and access rules unchanged |
| SEO graph works | Single escaped JSON-LD `@graph` parsed per page type; Rich Results Test/Schema Markup Validator output recorded for home, each article type, category, tag, trending, static page |

Screenshots alone are not evidence for permissions or cache. Use HTTP responses and logs.

## 6. Working with the schedule constraint

- The schedule in [`15-roadmap-and-backlog.md`](15-roadmap-and-backlog.md) is aggressive, and the owner-requested expanded scope (Arabic-first URLs, managed tags/tag hubs, modular flags, design presets, editorial trending/tools, full SEO graph) makes comfortable delivery 3-4+ weeks. If a day slips, apply the cut list in that document (including soft flag-based deferrals) before extending the deadline silently; expanded-scope features are not silently dropped.
- Build vertical slices in this order (matching the roadmap): database/model and permissions -> admin usability and backend plugins -> deployment/backup skeleton and first Cloudflare test -> public read pages -> SEO/cache/purge integration -> hardening, load, restore drill, polish.
- Do not spend time on visual polish before permissions, publishing, and backups work.
- Anything that requires Redis, background workers, or multi-server cache coordination is post-launch.

## 7. Handling errors and blockers

- If tests fail after two focused attempts, stop and use the systematic-debugging approach: reproduce, inspect the actual request/data, form a hypothesis, test it, then fix.
- Do not bypass a failed check by disabling the security control, disabling validation, turning off TypeScript strictness, or deleting the failing test.
- If blocked by a missing owner decision that has no safe default, ask one clear question with options and a recommendation. Do not batch multiple questions.
- If the owner asks for a feature not in the docs, respond with the change impact and create/update the relevant docs before coding. See [`16-feature-addition-playbook.md`](16-feature-addition-playbook.md).

## 8. Documentation update checklist

After each task, check whether these need edits:

- [ ] [`04-data-model.md`](04-data-model.md) if fields, collections, indexes, hooks, or URL rules changed.
- [ ] [`05-permissions.md`](05-permissions.md) if access rules or roles changed.
- [ ] [`06-frontend-blueprint.md`](06-frontend-blueprint.md) if routes, components, or UX changed.
- [ ] [`07-seo-and-redirects.md`](07-seo-and-redirects.md) if metadata, sitemap, robots, JSON-LD, or redirects changed.
- [ ] [`08-arabic-search.md`](08-arabic-search.md) if indexing/query rules changed.
- [ ] [`09-caching-and-performance.md`](09-caching-and-performance.md) if cache headers, Cloudflare rules, purge paths, or performance behavior changed.
- [ ] [`03-tech-stack.md`](03-tech-stack.md) if dependencies, versions, or scripts changed.
- [ ] [`12-configuration-and-env.md`](12-configuration-and-env.md) if env vars or defaults changed.
- [ ] [`13-deployment-and-operations.md`](13-deployment-and-operations.md) if Docker, Caddy, deployment, backup, or monitoring changed.
- [ ] [`18-research-log.md`](18-research-log.md) with sources checked and date.
- [ ] [`17-checklists.md`](17-checklists.md) if items were completed or changed.
- [ ] ADR added/superseded if a Decided item changed.

## 9. Safe commands and forbidden defaults

- Never commit `.env`, backup credentials, private keys, origin certificates, database dumps, or media files. Keep `.gitignore` and `.dockerignore` strict.
- Never run `docker compose down -v` against production unless the owner explicitly asks to destroy data after a verified backup.
- Never use `overrideAccess: true` in public page reads or public route handlers. Use it only in trusted server code where the caller is system code (bootstrap, jobs, cache purge internals) and document why.
- Never seed production with the template's destructive seed script. Seeds are dev-only and must refuse to run when `NODE_ENV=production`.
- Never expose Payload's GraphQL endpoint if unused. Disable GraphQL in Payload config to reduce surface area; verify the config key.
- Never disable TypeScript checks, ESLint, or tests to make a build pass.
- Never put the Cloudflare purge token in browser code (`NEXT_PUBLIC_*`).

## 10. Communication at the end of a phase

At the end of a phase, write a short handoff:

- Phase goal and status (Done / Partly done / Blocked).
- Checklist items completed with evidence links/summaries.
- Decisions changed and docs updated.
- Known issues and the next three tasks.
- Any one blocking question.

The handoff should be understandable to a patient non-expert. Avoid unexplained jargon.
