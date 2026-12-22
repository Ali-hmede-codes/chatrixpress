import { lexicalToPlainText } from './lexical'

export const AUTO_EXCERPT_MAX_LENGTH = 200

/**
 * Derive a readable card/SEO summary from the article body when the editor
 * leaves the excerpt empty. Keeps whole code points and adds a single ellipsis.
 */
export function deriveAutoExcerpt(
  content: unknown,
  maxLength: number = AUTO_EXCERPT_MAX_LENGTH,
): string {
  const text = lexicalToPlainText(content).replace(/\s+/g, ' ').trim()
  if (!text) return ''
  const limit = Math.max(1, Math.trunc(maxLength))
  const chars = Array.from(text)
  if (chars.length <= limit) return text
  return `${chars.slice(0, Math.max(1, limit - 1)).join('').trimEnd()}…`
}
