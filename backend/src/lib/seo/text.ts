/**
 * Text helpers for automatic SEO (docs/21 section 2). Pure functions.
 * Length counting uses grapheme clusters so Arabic diacritics attached to a
 * letter are never split mid-cluster.
 */

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('ar', { granularity: 'grapheme' })
    : null

export function toGraphemes(value: string): string[] {
  if (!value) return []
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(value), (part) => part.segment)
  }
  return Array.from(value)
}

/** Grapheme-safe visible length. */
export function textLength(value: string | null | undefined): number {
  return toGraphemes(String(value ?? '')).length
}

/** Collapse all whitespace runs (including newlines/tabs) to a single space. */
export function collapseWhitespace(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Strip simple HTML tags to plain text (used for externally imported data). */
export function stripHtml(value: unknown): string {
  if (value === null || value === undefined) return ''
  return collapseWhitespace(String(value).replace(/<[^>]*>/g, ' '))
}

/**
 * Truncate plain text at a word boundary to at most `max` graphemes, appending
 * `…` only when truncated. Returns the original (whitespace-collapsed) text
 * when it already fits.
 */
export function truncateText(
  input: unknown,
  max: number = 160,
): { text: string; truncated: boolean } {
  const clean = collapseWhitespace(input)
  const limit = Math.max(1, Math.trunc(max))
  if (!clean) return { text: '', truncated: false }
  if (toGraphemes(clean).length <= limit) return { text: clean, truncated: false }

  const room = Math.max(0, limit - 1)
  const words = clean.split(' ')
  let out = ''

  for (const word of words) {
    const candidate = out ? `${out} ${word}` : word
    if (toGraphemes(candidate).length <= room) {
      out = candidate
    } else {
      break
    }
  }

  if (!out) {
    out = toGraphemes(clean).slice(0, room).join('')
  }

  const trimmed = out.replace(/[\s،,.;:!?؟\-–—]+$/u, '')
  return { text: `${trimmed}…`, truncated: true }
}

/** Append `| {siteName}` only if the combined title fits the guidance (65). */
export function appendSiteName(
  title: string,
  siteName: string,
  maxLength: number = 65,
): string {
  const cleanTitle = collapseWhitespace(title)
  const cleanSite = collapseWhitespace(siteName)
  if (!cleanSite) return cleanTitle
  if (!cleanTitle) return cleanSite
  const combined = `${cleanTitle} | ${cleanSite}`
  return toGraphemes(combined).length <= maxLength ? combined : cleanTitle
}

export function hasArabicLetters(value: string): boolean {
  return /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF]/u.test(value)
}

/** True when the slug uses Arabic letters (docs/22 checklist: prefer Arabic slugs). */
export function isArabicFriendlySlug(slug: unknown): boolean {
  if (typeof slug !== 'string') return false
  const value = slug.trim()
  if (!value || value === 'news') return false
  return hasArabicLetters(value)
}

/** True when the slug consists only of Latin letters, digits and hyphens. */
export function isLatinOnlySlug(slug: unknown): boolean {
  if (typeof slug !== 'string') return false
  return /^[a-z0-9-]+$/i.test(slug.trim())
}

export function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  try {
    const url = new URL(trimmed)
    return (url.protocol === 'https:' || url.protocol === 'http:') && Boolean(url.hostname)
  } catch {
    return false
  }
}

export function isValidHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  try {
    return new URL(trimmed).protocol === 'https:'
  } catch {
    return false
  }
}

/** ISO string for a valid date value, otherwise undefined. */
export function toIsoDate(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const date = value instanceof Date ? value : new Date(value as string | number)
  if (Number.isNaN(date.getTime())) return undefined
  return date.toISOString()
}
