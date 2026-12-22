# ADR-0024: Article editor writing feedback and public alignment support

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decision owners:** Owner / builder
- **Related docs:** [`05-permissions.md`](../05-permissions.md), [`17-checklists.md`](../17-checklists.md), [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md), [`23-implementation-review.md`](../23-implementation-review.md), [`24-frontend-editorial-redesign.md`](../24-frontend-editorial-redesign.md), [`ADR-0010`](0010-simplified-editor-and-uploaded-video.md)

## Context

The owner asked for the admin redesign to make articles easy to create and to keep all the tools needed for a good article. The existing Lexical editor already offered headings, lists, links, quotes, alignment, indentation, images, video embeds, and a fixed toolbar, but three gaps remained in day-to-day writing:

- There was no live feedback on article length or reading time.
- The empty writing area was short, and the alignment/indentation choices made in the editor were not reflected in the public article renderer.
- The article editor needed a final polish pass after the custom admin shell work.

## Decision

1. Add an **editor stats UI field** after the article body. It:
   - is a Payload `ui` field, so it stores no database column and changes no API shape;
   - reads the live `content` form value, extracts plain text with `lexicalToPlainText`, and uses the existing reading-time helpers so editor and public estimates stay consistent;
   - shows word count, character count, and an estimated reading-time line, with a short writing prompt while empty.
2. Make the existing Lexical paragraph/heading/listitem/quote formatting visible on the public site:
   - map `format` (`left`, `center`, `right`, `justify`) and `indent` (`1`–`5`) values to stable `lexical-align-*` and `lexical-indent-*` classes;
   - apply matching CSS in the public `.prose-rtl` styles, including justified Arabic paragraphs and five indentation steps.
3. Increase the article editor writing surface to `min-height: 420px` on desktop and `300px` below 768px, scoped to `collection-edit--articles` so other rich-text fields are not affected.
4. Keep the existing article tabs, title emphasis, fixed toolbar, video block, relationship pickers, author restrictions, and all access rules unchanged. Do not add experimental table or text-color editor features in this pass; they would require additional public rendering and content validation.

## Consequences

### Positive

- Editors immediately see length and reading-time feedback while writing.
- Existing alignment and indentation tools now make a visible difference on the public article.
- The larger writing area is easier to use, especially on long articles.
- No schema, API payload, publishing, or access behavior changes.

### Negative / risks

- Live stats recompute from the Lexical state as the editor changes; very long rich-text documents add a little client work.
- Justified text changes the line shaping of existing paragraphs that carry `format: "justify"`; Chrome checks confirmed it remains readable.
- The stats and editor-height CSS are scoped to the article collection; Page rich-text editing is intentionally unchanged.

## Verification

- Chrome/CDP on article create: editor content area measured 420px tall; stats began at **0 كلمة / 0 حرف**, then typing a sample updated them to **11 كلمة / 64 حرف / قراءة في دقيقة واحدة**.
- Public article with seven stored `justify` paragraphs rendered `.lexical-align-justify` with computed `text-align: justify`; no horizontal overflow at 1600px.
- Alignment/indent mappings were added for paragraphs, headings, list items, and blockquotes; CSS for left/center/right/justify and five indent levels is present in the public prose styles.
- 207 unit tests and 34 integration tests pass; production build and restart pass; migration check reports no schema changes.
- Screenshots: [`admin-2026-12-22-editor-polish/article-editor-stats.png`](../assets/admin-2026-12-22-editor-polish/article-editor-stats.png), [`article-body.png`](../assets/admin-2026-12-22-editor-polish/article-body.png).
