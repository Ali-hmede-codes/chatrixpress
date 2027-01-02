# ChatrixPress documentation

This folder is the single source of truth for the ChatrixPress v1 build. Read it before writing code. If code and docs disagree, stop and follow the update protocol in [`01-ai-working-agreement.md`](01-ai-working-agreement.md).

## Reading order

### Every builder reads first

1. [`00-project-brief.md`](00-project-brief.md) - what is in scope, defaults, and resolved conflicts.
2. [`01-ai-working-agreement.md`](01-ai-working-agreement.md) - rules of work and official-doc re-check protocol.
3. [`02-architecture.md`](02-architecture.md) - components, request flows, trust boundaries.
4. [`03-tech-stack.md`](03-tech-stack.md) - versions, package budget, and compatibility notes.
5. [`15-roadmap-and-backlog.md`](15-roadmap-and-backlog.md) - order of work and acceptance criteria.

### Backend-first reading

- [`04-data-model.md`](04-data-model.md)
- [`05-permissions.md`](05-permissions.md)
- [`08-arabic-search.md`](08-arabic-search.md)
- [`10-media-storage.md`](10-media-storage.md)
- [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)
- [`20-hashtags-and-keywords.md`](20-hashtags-and-keywords.md)
- [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md)
- [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md)
- [`24-frontend-editorial-redesign.md`](24-frontend-editorial-redesign.md) - press-style homepage ticker, public author pages, article redesign/video, formatting toolbar/inline video blocks, auto-filled SEO metadata, masthead/reading layout; simplified tabbed editor + direct video uploads follow-up (ADR-0010); six selectable homepage section designs (ADR-0011); homepage top lead-list layout (ADR-0012); restored ticker + manual quick headlines (ADR-0013); one breaking-news source for bar/ticker (ADR-0014); cyclic 3D podcast carousel (ADR-0015); child-category sections + chip visibility (ADR-0016); custom primary/secondary colors (ADR-0017); 24-hour breaking-news expiry (ADR-0018); automatic newest top lead (ADR-0019); custom admin shell with article-only author workspace (ADR-0020); simplified settings with collapsed advanced groups (ADR-0021); Media card gallery with selectable table fallback, Categories/Tags/Videos/Users/Pages/Forms/Redirects/Search card views, content-global Arabic row labels/collapsed editors, article-editor stats/public alignment, automatic header category dropdowns and hashtag reuse, simple unboxed author pages and reference-style header menus (ADR-0022, ADR-0023, ADR-0024, ADR-0025, ADR-0026)
- [`07-seo-and-redirects.md`](07-seo-and-redirects.md)
- [`09-caching-and-performance.md`](09-caching-and-performance.md)
- [`11-security.md`](11-security.md)
- [`12-configuration-and-env.md`](12-configuration-and-env.md)
- [`25-webhooks.md`](25-webhooks.md) - send breaking news, new articles and news briefs to other systems
- [`26-ads.md`](26-ads.md) - your own ads, AdSense and optAd360
- [`13-deployment-and-operations.md`](13-deployment-and-operations.md)
- [`../DEPLOYMENT.md`](../DEPLOYMENT.md) - GitHub repository, fresh-VPS setup, update, rollback, and operations

### Frontend reading

- [`06-frontend-blueprint.md`](06-frontend-blueprint.md)
- [`07-seo-and-redirects.md`](07-seo-and-redirects.md)
- [`09-caching-and-performance.md`](09-caching-and-performance.md)
- [`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md)
- [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md)

### Verification and change control

- [`14-testing-and-launch.md`](14-testing-and-launch.md)
- [`16-feature-addition-playbook.md`](16-feature-addition-playbook.md)
- [`17-checklists.md`](17-checklists.md)
- [`18-research-log.md`](18-research-log.md)
- [`23-implementation-review.md`](23-implementation-review.md) - current implementation status and review evidence
- [`adr/`](adr/) - decisions with reasons
- [`templates/`](templates/) - ADR, task, and doc-update templates

## Status legend

| Status | Meaning |
| --- | --- |
| **Decided** | Default choice. Do not change without a new or updated ADR. |
| **Verify at build** | Checked once on 18 Dec 2026, but the exact version, setting, or limit must be re-checked against current official docs before use. |
| **Open (non-blocking)** | The builder continues with a default; the owner may change it later. |
| **Blocking** | Cannot continue safely. Ask one question and wait. There are currently no blocking questions. |

## How to update these docs

Every implementation task ends with a docs check. Update the relevant file, the research log, and the checklist status when a tested fact differs from this pack. Use [`templates/doc-update.md`](templates/doc-update.md) as the commit/PR note template.

Do not silently change a **Decided** item. Add an ADR that supersedes the old one, then update the affected docs.

## Document map

| File | Purpose |
| --- | --- |
| `00-project-brief.md` | Normalized brief, scope, defaults, conflicts, assumptions |
| `01-ai-working-agreement.md` | AI behavior, verification protocol, evidence rules |
| `02-architecture.md` | System context, containers, request/data flows, scale path |
| `03-tech-stack.md` | Libraries, versions, licenses, rejected options, package budget |
| `04-data-model.md` | Collections, globals, fields, indexes, lifecycle |
| `05-permissions.md` | Roles, access matrix, author draft-only write rules, tests |
| `06-frontend-blueprint.md` | Routes, RTL system, components, page templates |
| `07-seo-and-redirects.md` | URLs, metadata, sitemaps, robots, JSON-LD, redirects |
| `08-arabic-search.md` | Arabic normalization, search index, query rules |
| `09-caching-and-performance.md` | Cloudflare cache, purge, headers, image optimization, load tests |
| `10-media-storage.md` | Local media layout, upload validation, image sizes, serving |
| `11-security.md` | Threat model and controls |
| `12-configuration-and-env.md` | Environment variables and config defaults |
| `13-deployment-and-operations.md` | Compose, Caddy, deploy, migrations, backup, restore, monitoring |
| `14-testing-and-launch.md` | Test strategy, load test, launch gates |
| `15-roadmap-and-backlog.md` | Phased backend-first backlog and realistic schedule |
| `16-feature-addition-playbook.md` | Safe path for adding features after v1 |
| `17-checklists.md` | Phase, security, SEO, performance, backup, launch checklists |
| `18-research-log.md` | Official sources checked, findings, items to re-check |
| `19-modular-features-and-removal.md` | Feature module/flag framework, slots, soft disable, hard removal contract |
| `20-hashtags-and-keywords.md` | Managed tags, article hashtags, tag hubs, indexability gate, tag tests |
| `21-seo-automation-and-schemas.md` | Automatic metadata/fallback rules, full JSON-LD schema graph, SEO audit helper |
| `22-design-and-editorial-tools.md` | Curated design presets, editorial trending, writing/editorial tools |
| `23-implementation-review.md` | 19 Dec 2026 backend/docs review: verified behavior, fixes, remaining launch gaps |
| `24-frontend-editorial-redesign.md` | 19–20 Dec 2026 frontend/editorial pass: animated news bar/ticker, public author directory/profiles, article layout/video, borderless cards, light branded admin/login, formatting toolbar/inline video blocks, auto-filled editable SEO metadata, social icons, components; six selectable homepage section designs (ADR-0011); homepage top lead-list layout (ADR-0012); restored ticker + manual quick headlines (ADR-0013); one breaking-news source for bar/ticker (ADR-0014); cyclic 3D podcast carousel (ADR-0015); child-category sections + chip visibility (ADR-0016); custom primary/secondary colors (ADR-0017); 24-hour breaking-news expiry (ADR-0018); automatic newest top lead from all categories (ADR-0019); custom role-aware admin shell, author-only Articles workspace, switch-style settings (ADR-0020); advanced settings grouped behind collapsibles (ADR-0021); Media card gallery, Categories/Tags/Videos/Users/Pages/Forms/Submissions/Redirects/Search card views, table fallbacks (ADR-0022); content-global row labels and collapsed rows (ADR-0023); article-editor live stats and public alignment (ADR-0024); automatic header category dropdowns and hashtag reuse (ADR-0025); simple unboxed author pages and reference-style header menus (ADR-0026) |
| `25-webhooks.md` | Webhook guide: setup, message format, signature examples, security, troubleshooting |
| `26-ads.md` | Ads guide: adding an ad, places and sizes, turning on AdSense or optAd360, common problems, official sources |

## Architecture Decision Records

- [`adr/0001-local-media-and-offsite-backups.md`](adr/0001-local-media-and-offsite-backups.md)
- [`adr/0002-cloudflare-edge-cache-with-dynamic-origin.md`](adr/0002-cloudflare-edge-cache-with-dynamic-origin.md)
- [`adr/0003-author-draft-only-writes.md`](adr/0003-author-draft-only-writes.md)
- [`adr/0004-article-urls-id-plus-arabic-slug.md`](adr/0004-article-urls-id-plus-arabic-slug.md) (superseded for path shape by ADR-0005; no-tag-pages clause superseded by ADR-0007)
- [`adr/0005-arabic-article-url-path.md`](adr/0005-arabic-article-url-path.md)
- [`adr/0006-modular-features-and-flags.md`](adr/0006-modular-features-and-flags.md)
- [`adr/0007-managed-hashtags-and-tag-hub.md`](adr/0007-managed-hashtags-and-tag-hub.md)
- [`adr/0008-curated-design-and-editorial-trending.md`](adr/0008-curated-design-and-editorial-trending.md)
- [`adr/0009-public-author-pages-and-article-video.md`](adr/0009-public-author-pages-and-article-video.md)
- [`adr/0010-simplified-editor-and-uploaded-video.md`](adr/0010-simplified-editor-and-uploaded-video.md)
- [`adr/0011-homepage-section-designs.md`](adr/0011-homepage-section-designs.md)
- [`adr/0012-homepage-top-lead-list.md`](adr/0012-homepage-top-lead-list.md)
- [`adr/0013-manual-ticker-and-breaking-headlines.md`](adr/0013-manual-ticker-and-breaking-headlines.md)
- [`adr/0014-single-breaking-news-source-for-ticker.md`](adr/0014-single-breaking-news-source-for-ticker.md)
- [`adr/0015-cyclic-3d-podcast-carousel.md`](adr/0015-cyclic-3d-podcast-carousel.md)
- [`adr/0016-homepage-section-subcategory-targeting-and-chips.md`](adr/0016-homepage-section-subcategory-targeting-and-chips.md)
- [`adr/0017-custom-primary-and-secondary-brand-colors.md`](adr/0017-custom-primary-and-secondary-brand-colors.md)
- [`adr/0018-24-hour-breaking-news-expiry.md`](adr/0018-24-hour-breaking-news-expiry.md)
- [`adr/0019-automatic-top-lead-stories.md`](adr/0019-automatic-top-lead-stories.md)
- [`adr/0020-custom-admin-shell-and-author-article-workspace.md`](adr/0020-custom-admin-shell-and-author-article-workspace.md)
- [`adr/0021-admin-settings-simplification.md`](adr/0021-admin-settings-simplification.md)
- [`adr/0022-admin-list-enhancements-and-media-gallery.md`](adr/0022-admin-list-enhancements-and-media-gallery.md)
- [`adr/0023-readable-admin-array-editors.md`](adr/0023-readable-admin-array-editors.md)
- [`adr/0024-article-editor-polish.md`](adr/0024-article-editor-polish.md)
- [`adr/0025-header-categories-and-hashtag-reuse.md`](adr/0025-header-categories-and-hashtag-reuse.md)
- [`adr/0026-public-author-design-and-header-menu-style.md`](adr/0026-public-author-design-and-header-menu-style.md)
- [`adr/0027-vps-docker-setup-and-update-automation.md`](adr/0027-vps-docker-setup-and-update-automation.md)
- [`adr/0028-author-breaking-news-and-own-profile.md`](adr/0028-author-breaking-news-and-own-profile.md)
- [`adr/0029-flexible-header-logo-and-aspect-ratios.md`](adr/0029-flexible-header-logo-and-aspect-ratios.md)
- [`adr/0030-simple-responsive-admin-design.md`](adr/0030-simple-responsive-admin-design.md)
- [`adr/0031-short-lived-public-read-cache.md`](adr/0031-short-lived-public-read-cache.md)
- [`adr/0032-configurable-around-the-clock-box.md`](adr/0032-configurable-around-the-clock-box.md)
- [`adr/0033-outgoing-webhooks.md`](adr/0033-outgoing-webhooks.md)
- [`adr/0034-automatic-and-manual-trending.md`](adr/0034-automatic-and-manual-trending.md)
- [`adr/0035-normal-headlines-and-headline-media.md`](adr/0035-normal-headlines-and-headline-media.md)
- [`adr/0036-ads-system.md`](adr/0036-ads-system.md)
- [`adr/0037-optional-author-publishing.md`](adr/0037-optional-author-publishing.md)
- [`adr/0038-automatic-news-brief.md`](adr/0038-automatic-news-brief.md)
- [`adr/0039-stories.md`](adr/0039-stories.md)
- [`adr/0040-article-panel.md`](adr/0040-article-panel.md)
- [`adr/0041-easy-admin.md`](adr/0041-easy-admin.md)
- [`adr/0042-open-story-section-designs.md`](adr/0042-open-story-section-designs.md)
- [`adr/0043-breaking-news-look.md`](adr/0043-breaking-news-look.md)
