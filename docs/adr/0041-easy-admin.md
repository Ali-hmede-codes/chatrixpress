# ADR-0041: An admin built around tasks and phones

- **Status:** Accepted
- **Date:** 2 Jan 2027
- **Related docs:** [ADR-0030](0030-simple-responsive-admin-design.md), [`components/admin/README.md`](../../backend/src/components/admin/README.md)

## Context

The owner finds the admin hard to use, above all on a phone. The menu had about 25 entries, an article was one long form, homepage designs were chosen from a list of names, and settings had long technical explanations.

## Decision

Payload still provides login, access, saving, drafts, versions and the text editor (ADR-0030). On top of it:

1. **Articles are written in four steps:** الكتابة, الصورة, التصنيف, النشر. The last step lists what is missing and links to it. The steps are unnamed tabs, so field paths and stored data do not change.
2. **The category is picked by tapping it.** Subcategories appear after their parent is tapped. Admins can add a category there.
3. **Designs are chosen from small drawings**, other short lists from buttons.
4. **Homepage sections** are added by tapping a category, moved with arrows, and hidden with the eye button. Hidden sections keep their settings. This is the new field `homepage.sections.visible`.
5. **The menu keeps daily work only.** Every settings screen is on **كل الإعدادات** (`/admin/settings`), which has a search box.
6. **On phones** the menu is a sheet of large buttons, and the step buttons replace the bottom tab bar while writing an article.
7. **Long settings screens are split into tabs**, and help texts are short and avoid technical words.

## Alternatives

- **A new admin app instead of Payload:** it would rebuild login, permissions, drafts, uploads and the editor to change how they look.
- **Separate pages for each step:** an unfinished article would have to be saved between steps.

## Consequences

- A new settings screen must be added to `settings-links.ts`, or nobody will find it.
- The article `tabs` field must stay first in the form: `ARTICLE_TABS_PATH` and the SEO plugin depend on it.
- The review step presses Payload's own `#action-save` and `#action-save-draft` buttons. Check them after a Payload upgrade.
- Migration `20270102_102151_homepage_section_visible` adds one column. Existing sections stay visible.
