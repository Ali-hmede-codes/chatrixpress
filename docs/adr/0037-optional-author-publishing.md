# ADR-0037: The admin may let authors publish their own articles

- **Status:** Accepted
- **Date:** 30 Dec 2026
- **Amends:** [ADR-0003](0003-author-draft-only-writes.md) (authors could never publish)
- **Related docs:** [`05-permissions.md`](../05-permissions.md), [`04-data-model.md`](../04-data-model.md)

## Context

The owner asked that authors can publish directly, with a setting the admin controls.

## Decision

1. `site-settings` gets `authorsCanPublish` (default off). Only an admin can change it. It covers all authors.
2. Off: ADR-0003 applies as before. Every author write is a draft.
3. On: an author may publish, update, schedule and unpublish **their own** articles without review.
4. Still admin only in both cases: deleting, other people's articles, version history, the byline, `publishedAt`, `featured`, `breaking`, `trending`.
5. The setting is read from the database on each write, never cached, and counts as off if it cannot be read.
6. It is not a feature flag, because flags are never authorization.

## Consequences

- Migration `20261230_100147_add_authors_can_publish`.
- Publishing checks (required fields, text limits) apply to authors too.
- Turning it off keeps articles already published. Later author edits to them are drafts again, and an author's scheduled publish that has not run yet is refused.
