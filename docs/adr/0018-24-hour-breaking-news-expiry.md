# ADR-0018: 24-hour automatic expiry for manual breaking headlines

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decision owners:** Owner / builder
- **Supersedes / superseded by:** amends ADR-0014 (manual source for breaking headlines)
- **Related docs:** [`04-data-model.md`](../04-data-model.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`ADR-0014`](0014-single-breaking-news-source-for-ticker.md)

## Context

The owner asked for breaking headlines to disappear automatically after 24 hours. The single **الأخبار العاجلة** (`breaking-news`) global is a manual quick-headline list; its array rows previously had no timestamp, so a headline remained forever until an editor deleted it. Article-level breaking markers already use a 24-hour `publishedAt` window on the homepage.

## Decision

1. Add a server-managed `addedAt` date field to every quick-news row. New rows are stamped automatically; editing an existing row preserves its original timestamp.
2. Manual quick-news rows expire 24 hours after `addedAt`. Public and admin reads filter expired rows via a global after-read hook, so expired headlines cannot be displayed or edited accidentally.
3. A global before-change hook stamps missing times, preserves existing times, and prunes expired rows from the stored array on the next save. The next save therefore removes stale rows from the database as well.
4. Migration `20261220_190741_add_breaking_news_expiry` adds the nullable `added_at` column to `breaking_news_items` and backfills existing rows from the global's `updated_at` (the best available historical timestamp), so the currently stale row expires immediately.
5. Do not change article-level breaking semantics: article breaking markers remain based on the 24-hour `publishedAt` window; normal articles never disappear from the site after 24 hours.

## Consequences

### Positive

- Editors no longer need to remember to delete old “عاجل” rows; they disappear automatically after 24 hours.
- Admin and public reads agree on which headlines are active.
- New rows receive timestamps without editor action; editing a headline does not extend its lifetime.

### Negative / risks

- After 24 hours, an expired row remains in the database until the next save (all reads hide it); admin read hooking and before-change pruning make it invisible in the meantime.
- Existing rows had no per-row creation time, so the migration uses the global `updated_at`; in the rare case of several old rows added at different times, their expiry starts from the same approximation.
- Cloudflare HTML cache can keep a rendered page for up to its normal TTL (300 seconds) after expiry; the origin is dynamic and returns only active rows on the next request.

## Verification required

- Unit tests for 24-hour expiry, boundary behavior, and timestamp stamping.
- HTTP integration: an expired row submitted with an old timestamp never appears on the homepage; active rows still do.
- Fresh-database migration run including the new migration.
- Typecheck, unit tests, integration tests and production build.

## Rollback / exit plan

Removing the read/change hooks and field returns the previous permanent-until-deleted behavior. The migration is additive; the column can be dropped in a later migration if the feature is removed.
