type BlockLike = { type?: unknown; children?: unknown }

const isText = (block: BlockLike | undefined) =>
  block?.type === 'paragraph' && Array.isArray(block.children) && block.children.length > 0

/**
 * After which top-level block «أخبار مقترحة» stands: from the fifth paragraph
 * on, never where an ad stands, never before a list or a picture, and always
 * with more text to come. `null` for short stories.
 */
export function suggestionIndex(
  blocks: unknown,
  taken: ReadonlyArray<number | null> = [],
): number | null {
  const list = Array.isArray(blocks) ? (blocks as BlockLike[]) : []
  let paragraphs = 0
  for (let index = 0; index < list.length - 1; index += 1) {
    if (!isText(list[index])) continue
    paragraphs += 1
    if (paragraphs < 5 || taken.includes(index)) continue
    const next = list[index + 1]
    if ((isText(next) || next?.type === 'heading') && list.slice(index + 1).some(isText)) return index
  }
  return null
}
