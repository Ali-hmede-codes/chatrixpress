# ADR-0030: One simple, responsive admin design

- **Status:** Accepted
- **Date:** 2026-12-25 (menu, article form and dashboard changed by [ADR-0041](0041-easy-admin.md))
- **Decision owners:** Owner / builder
- **Related docs:** [`06-frontend-blueprint.md`](../06-frontend-blueprint.md), [`ADR-0020`](0020-custom-admin-shell-and-author-article-workspace.md), [`ADR-0022`](0022-admin-list-enhancements-and-media-gallery.md), [`backend/src/components/admin/README.md`](../../backend/src/components/admin/README.md)

## Context

The owner asked for a full admin redesign: same functionality, simple, and easy on every screen size. The previous admin was restyled tab by tab in one 3,800-line stylesheet. The menu was hidden on laptops, the articles table was cut off on phones, the article form was one very long column, and text was small.

## Decision

- Keep Payload for login, access rules, forms, drafts, versions, uploads, and the editor. Replace what it looks like, not what it does. No schema, migration, access, or API change.
- Split the styles into four files under `backend/src/app/(payload)/`: `admin-theme.css` (tokens, buttons, fields), `admin-shell.css` (menu, top bar, login), `admin-lists.css` (dashboard, lists), `admin-editor.css` (document pages, custom fields). Payload's own CSS sits in a cascade layer, so these unlayered files win without `!important`.
- Navigation: a fixed sidebar from 1024px that can collapse to icons, a drawer on tablets, and a bottom tab bar plus drawer on phones.
- Lists share `ListShell`: the cards/table toggle, count, and card layout. Articles get **الكل / منشورة / مسودات** tabs that set the normal list filter. When a table has under 900px of room, each row becomes a card using the same markup, so selection, sorting, and links still work.
- Article editor: cover, category, tags, and video move to a side column (below the text on small screens). They stay top-level fields with the same names, so data paths do not change.
- Breaking news hides Payload's save bar, because each headline saves by itself.

## Consequences

- The styles depend on Payload class names and `useListQuery`. After a Payload upgrade, re-check the pages below.
- The collapsed-menu choice is stored per browser; the cards/table choice is not stored.
- Two existing defects were fixed on the way: saved tags could stay invisible in the article editor, and the breaking-news timer could read "23 س 60 د".

## Verification

- 30 admin pages loaded at 360, 820, and 1100px: no horizontal page scroll.
- By hand on a throwaway database: write, set cover/category/tag, and publish an article; status tabs, search, row selection, cards/table toggle; add/edit/delete breaking news; save a settings switch; collapse the menu; drawer focus and Escape; author menu; logout.
- Typecheck, 244 unit tests, 38 integration tests, and a production build pass.
