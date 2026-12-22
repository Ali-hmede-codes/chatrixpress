/**
 * Lexical rich-text helpers. Pure functions, no Payload imports, so they can be
 * used by the search sync hook, SEO helpers, and tests.
 */

export const MAX_PLAIN_TEXT_LENGTH = 20000

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null
}

const BLOCK_TYPES = new Set([
  'root',
  'paragraph',
  'heading',
  'quote',
  'list',
  'listitem',
  'code',
  'table',
  'tablerow',
  'tablecell',
])

const ALIGNMENT_CLASS_NAMES = {
  left: 'lexical-align-left',
  center: 'lexical-align-center',
  right: 'lexical-align-right',
  justify: 'lexical-align-justify',
} as const

/**
 * Map Lexical element formatting (paragraph/heading alignment and indentation)
 * to stable CSS classes so the public renderer matches the editor toolbar.
 */
export function lexicalBlockClasses(node: unknown): string | undefined {
  if (!isRecord(node)) return undefined
  const classes: string[] = []
  if (
    typeof node.format === 'string' &&
    Object.prototype.hasOwnProperty.call(ALIGNMENT_CLASS_NAMES, node.format)
  ) {
    classes.push(ALIGNMENT_CLASS_NAMES[node.format as keyof typeof ALIGNMENT_CLASS_NAMES])
  }
  const indent = Number(node.indent)
  if (Number.isFinite(indent) && indent > 0) {
    classes.push(`lexical-indent-${Math.min(5, Math.trunc(indent))}`)
  }
  return classes.length > 0 ? classes.join(' ') : undefined
}

/**
 * Extract plain text from a Lexical editor state.
 * Walks children recursively, collects `text` fields, treats line breaks and
 * block boundaries as spaces, ignores decoration, caps at maxLength chars.
 */
export function lexicalToPlainText(
  value: unknown,
  maxLength: number = MAX_PLAIN_TEXT_LENGTH,
): string {
  if (!value) return ''
  const root = isRecord(value) && isRecord(value.root) ? value.root : value

  const parts: string[] = []
  let length = 0

  const push = (text: string) => {
    if (!text || length >= maxLength) return
    const chunk = text.slice(0, maxLength - length)
    parts.push(chunk)
    length += chunk.length
  }

  const walk = (node: unknown) => {
    if (!node || length >= maxLength) return
    if (typeof node === 'string') {
      push(node)
      return
    }
    if (!isRecord(node)) return

    if (typeof node.text === 'string') {
      push(node.text)
      return
    }

    if (node.type === 'linebreak') {
      push(' ')
      return
    }

    const children = Array.isArray(node.children) ? node.children : null
    if (children) {
      for (const child of children) {
        if (length >= maxLength) break
        walk(child)
      }
    }

    if (typeof node.type === 'string' && BLOCK_TYPES.has(node.type)) {
      push(' ')
    }
  }

  walk(root)

  return parts
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

/**
 * Safe link URL validation for rich text link nodes (docs/04 section 7).
 * Allows http(s):, mailto:, and site-relative paths starting with a single "/".
 * Rejects javascript:, data:, vbscript:, protocol-relative "//", and anything else.
 */
export function isSafeLinkUrl(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string') return false
  const url = raw.trim()
  if (!url) return false
  // Reject control characters and whitespace inside the URL
  if (/[\u0000-\u001F\u007F\s]/.test(url)) return false
  if (url.startsWith('//')) return false
  if (url.startsWith('/')) return true
  if (/^https?:\/\/[^\s/]+/i.test(url)) return true
  if (/^mailto:[^\s]+$/i.test(url)) return true
  return false
}
