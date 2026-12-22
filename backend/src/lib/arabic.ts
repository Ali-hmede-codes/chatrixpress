/**
 * Arabic text helpers shared by search indexing, querying, slugs, and tags.
 * Single source of truth for normalization (docs/08-arabic-search.md).
 */

const ZERO_WIDTH_AND_BIDI = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g
const TATWEEL = /\u0640/g
const ALEF_FORMS = /[\u0623\u0625\u0622\u0671]/g
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g
const EXTENDED_ARABIC_INDIC_DIGITS = /[\u06F0-\u06F9]/g

export const MAX_QUERY_RAW_LENGTH = 100
export const MAX_QUERY_TOKENS = 8
export const MAX_TOKEN_LENGTH = 40
export const MAX_SLUG_LENGTH = 100
export const SLUG_FALLBACK = 'news'

/**
 * Normalize Arabic/Latin text for search indexing and query parsing.
 * Exact algorithm order is specified in docs/08-arabic-search.md section 2.
 */
export function normalizeArabic(input: string | null | undefined): string {
  if (input === null || input === undefined) return ''

  let value = String(input)

  // 1. Unicode NFKC (presentation forms -> base letters)
  value = value.normalize('NFKC')
  // 2. Zero-width and bidi control characters
  value = value.replace(ZERO_WIDTH_AND_BIDI, '')
  // 3. Arabic diacritics / tashkeel / Quranic marks
  value = value.replace(DIACRITICS, '')
  // 4. Tatweel
  value = value.replace(TATWEEL, '')
  // 5. Alef forms -> bare alef
  value = value.replace(ALEF_FORMS, '\u0627')
  // 6. Taa marbuta -> haa
  value = value.replace(/\u0629/g, '\u0647')
  // 7. Alef maqsura -> yaa
  value = value.replace(/\u0649/g, '\u064A')
  // 8. Arabic-Indic and Extended Arabic-Indic digits -> Western digits
  value = value.replace(ARABIC_INDIC_DIGITS, (d) =>
    String(d.charCodeAt(0) - 0x0660),
  )
  value = value.replace(EXTENDED_ARABIC_INDIC_DIGITS, (d) =>
    String(d.charCodeAt(0) - 0x06f0),
  )
  // 9. Lowercase Latin letters (locale-independent)
  value = value.toLowerCase()
  // 10. Non letter/number characters -> single space
  value = value.replace(/[^\p{L}\p{N}]+/gu, ' ')
  // 11. Collapse whitespace and trim
  return value.replace(/\s+/g, ' ').trim()
}

/**
 * Arabic-first slug: preserves Arabic letters as written (no transliteration,
 * no ة->ه / أ->ا / ى->ي), removes diacritics, tatweel, zero-width/bidi controls,
 * converts Arabic-Indic digits to Western digits, lowercases Latin, replaces
 * whitespace/punctuation with hyphens, collapses/trims hyphens, max 100 chars,
 * fallback "news".
 */
export function slugifyArabic(
  input: string | null | undefined,
  fallback: string = SLUG_FALLBACK,
): string {
  if (input === null || input === undefined) return fallback

  let value = String(input).normalize('NFKC')
  value = value.replace(ZERO_WIDTH_AND_BIDI, '')
  value = value.replace(DIACRITICS, '')
  value = value.replace(TATWEEL, '')
  value = value.replace(ARABIC_INDIC_DIGITS, (d) =>
    String(d.charCodeAt(0) - 0x0660),
  )
  value = value.replace(EXTENDED_ARABIC_INDIC_DIGITS, (d) =>
    String(d.charCodeAt(0) - 0x06f0),
  )
  value = value.toLowerCase()
  // Replace every run of characters that are not Unicode letters/numbers with a hyphen
  value = value.replace(/[^\p{L}\p{N}]+/gu, '-')
  value = value.replace(/-+/g, '-').replace(/^-+|-+$/g, '')

  if (value.length > MAX_SLUG_LENGTH) {
    value = value.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, '')
  }

  return value.length > 0 ? value : fallback
}

/**
 * Parse a reader query into normalized search tokens.
 * - raw query is trimmed to 100 chars before normalization
 * - normalized, split on spaces, each token truncated to 40 chars
 * - de-duplicated, first 8 tokens kept
 */
export function tokenizeQuery(raw: string | null | undefined): string[] {
  if (!raw) return []
  const capped = String(raw).slice(0, MAX_QUERY_RAW_LENGTH)
  const normalized = normalizeArabic(capped)
  if (!normalized) return []

  const seen = new Set<string>()
  const tokens: string[] = []
  for (const part of normalized.split(' ')) {
    if (!part) continue
    const token = part.slice(0, MAX_TOKEN_LENGTH)
    if (seen.has(token)) continue
    seen.add(token)
    tokens.push(token)
    if (tokens.length >= MAX_QUERY_TOKENS) break
  }
  return tokens
}

/**
 * Validate a slug segment: Unicode letters/numbers plus single hyphens,
 * no leading/trailing hyphen, 1..100 chars.
 */
export function isValidSlug(slug: string | null | undefined): boolean {
  if (typeof slug !== 'string') return false
  if (slug.length < 1 || slug.length > MAX_SLUG_LENGTH) return false
  return /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(slug)
}

/** Convert Western digits in a string to Western digits (identity) - kept for clarity. */
export function toWesternDigits(input: string | number | null | undefined): string {
  return String(input ?? '').replace(
    /[\u0660-\u0669\u06F0-\u06F9]/g,
    (d) => {
      const code = d.charCodeAt(0)
      if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660)
      return String(code - 0x06f0)
    },
  )
}

/** Parse a positive integer page number; returns 1 for invalid input. */
export function parsePageNumber(
  value: string | string[] | null | undefined,
  fallback = 1,
): number {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) return fallback
  const normalized = toWesternDigits(raw.trim())
  if (!/^\d+$/.test(normalized)) return fallback
  const n = Number.parseInt(normalized, 10)
  return Number.isFinite(n) && n >= 1 ? n : fallback
}
