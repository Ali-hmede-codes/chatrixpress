# ADR-0003: Authors edit their own articles through draft-only writes

- **Status:** Accepted, with test-verified fallback
- **Date:** 18 Dec 2026
- **Decision owners:** Build team
- **Related docs:** [`05-permissions.md`](../05-permissions.md), [`04-data-model.md`](../04-data-model.md), [`14-testing-and-launch.md`](../14-testing-and-launch.md)

## Context

The brief gives exactly two staff roles, **admin** and **author**. An admin publishes. Authors write and edit their own articles and must not publish, unpublish, schedule, delete, manage users/settings/layout/redirects, or see other authors' drafts. These rules must be enforced server-side, not only by hiding admin UI controls.

Two ways to interpret "authors can edit their own articles":

1. **Draft-only access:** authors may edit only documents whose live `_status` is `draft`. Once an admin publishes an article, the author can no longer edit it (unless an admin unpublishes it).
2. **Draft-only writes:** authors may open and edit their own published article, but every author save becomes a pending draft version. The live published row remains unchanged and publicly visible until an admin publishes the pending changes.

The second is more useful for a newsroom (authors fix typos/updates without taking the article offline) but is harder to enforce safely: a naive author update request could modify the live published row, unpublish it, or publish a draft.

Payload's operations have relevant behavior (verified in Payload 3.x source/docs on 18 Dec 2026; re-verify in the installed 3.97.0 version):

- Collection `beforeOperation` hooks run before access checks for `update` operations, and receive the operation args, so a guard there can force draft semantics before the update operation decides what to write.
- `updateDocument` computes `isSavingDraft` from the incoming draft flag/`_status` before `beforeChange` hooks run. A guard placed only in `beforeChange` would be too late to keep a live row from changing.
- Access functions for update can receive bulk/collection-level calls without a specific document ID; ownership must therefore be expressed as a query constraint (`{ author: { equals: user.id } }`), not by comparing an `id` argument.
- Draft writes can be invoked with or without an explicit draft flag depending on client/endpoint; the guard must cover all of them and reject explicit publish/unpublish/schedule intents.

## Decision

Adopt **interpretation 2 (pending draft revisions)** as the target, enforced server-side:

1. **Create:** any authenticated staff member can create an article. For an author, the server forces the new document to `_status: 'draft'` and sets `author`/`authorName` from the session user. An explicit attempt to create as published is rejected (403) or forced to draft — test/choose one documented behavior; default is **reject with 403** if the client sends `_status: 'published'`.
2. **Update access:** admin may update all documents. An author may update only documents they own (query constraint). Author update payloads that request publishing (`_status: 'published'`) are rejected.
3. **`beforeOperation` draft-only guard** for non-admin staff on article create/update:
   - Derive role from `req.user` server-side. Skip when access is overridden or for system operations without a user (migrations/jobs) and for admins.
   - On update of an author's own document, after rejecting publish intent, force the installed Payload version's draft-save semantics (e.g. `args.draft = true` or equivalent) so the operation writes a draft version and leaves the live published row untouched. This applies whether or not the client supplied a draft flag.
   - Reject explicitly with a 403 `APIError` when the caller tries to publish, unpublish, schedule publish/unpublish, or otherwise change live status. Exact request shapes for publish/unpublish/schedule in Payload admin/REST must be probed in tests, not guessed.
   - On create, force `_status: 'draft'`.
4. **Defense in depth in `beforeChange`:** strip/reject author-originated changes to `author`/`authorName`; ensure no author-originated publish can slip through; set `publishedAt` only on real publish transitions.
5. **Draft-only saves do not purge public cache or change search**: live row unchanged; hooks must not treat draft saves as public changes.
6. **Admin publishing:** admin reviews the pending draft in the admin UI, previews, and publishes; that publishes all pending field changes and triggers search sync + cache purge. Authors cannot publish, unpublish, restore versions, schedule, or delete.
7. **Fallback (mandatory if tests cannot prove safety):** use the official update access constraint `{ _status: { equals: 'draft' } }` for authors, restricting authors to editing drafts only. Record an ADR update, update permissions/user docs, and tell the owner. Do **not** ship a half-working guard.

### Required tests before considering this done

Run real HTTP requests against the app + PostgreSQL with real session cookies (full list PERM-01..PERM-33 in [`05-permissions.md`](../05-permissions.md)). At minimum:

- Author updates own published article **without** a draft flag → live row unchanged, draft version created. Re-read anonymously: old title/body still live.
- Author updates with `draft=true` → same.
- Author sends `_status: 'published'` on own draft or published article → 403, no live change.
- Author attempts unpublish (send `_status: 'draft'` outside draft mode) → live row unchanged (or 403); never leaves public site.
- Author sends schedule/publish/unpublish requests matching admin UI/REST shapes → 403, no job created.
- Author creates with `_status: 'published'` → 403 or draft, never public.
- Author updates another author's article → 403/404; author reads another's draft → 403/404.
- Author bulk/collection-level updates follow same rules.
- Admin publish pending draft updates live row, search, purge.
- System scheduled job (no user) still publishes/unpublishes correctly.
- If guard requires monkey-patching Payload internals or tests cannot cover a path reliably, switch to the fallback instead of patching.

## Consequences

### Positive

- Useful newsroom workflow: authors can prepare revisions to published articles without taking them offline.
- Publishing authority and public changes remain admin-only, enforced before access/write logic.
- Live site, search index, and cache remain consistent until admin publishes.

### Negative / risks

- Depends on Payload internal hook/argument semantics; must be re-tested on every Payload upgrade (all packages updated together).
- Slightly more complex admin UX: authors editing published articles need to understand changes are pending. Admin needs a way to see pending draft differences/preview. Label clearly in Arabic ("لديك تغييرات غير منشورة" / "مراجعة ونشر").
- If Payload changes draft-write arguments, tests fail and the fallback may be required.
- Version history UI for authors remains restricted in v1 (test whether pending draft editing works with `readVersions` admin-only; grant own-only version reads only with verified ownership constraint if needed).

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Authors edit drafts only (official `{ _status: 'draft' }` constraint) | Safe fallback, simpler; loses ability to revise published articles without unpublishing. Chosen if guard cannot be proven safe. |
| Authors publish own articles | Violates brief: admin only publishes. |
| Custom "submit for review" status/collection | Extra state machine/workflows, out of v1; revisit post-launch. |
| Hide publish buttons only in admin UI | Insecure; direct API calls would bypass. Rejected. |

## Verification required at build

- Read installed Payload 3.97.0 operation/hook source for create/update/bulk update/schedule paths and confirm where `beforeOperation` and draft flags apply.
- Encode tests above as an automated permission suite; run on every access/hook/Payload change.
- Confirm admin can publish pending drafts and that author draft saves leave public output, search, and Cloudflare cache untouched.
- Record any deviation/fallback in this ADR and [`05-permissions.md`](../05-permissions.md).
