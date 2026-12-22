import { normalizeArabic } from '../../../lib/arabic'

export const MAX_TAG_TITLE_LENGTH = 60
export const MAX_TAG_ALIAS_LENGTH = 40
export const MAX_TAG_ALIASES = 10
export const MAX_ARTICLE_TAGS = 10
export const TAG_RESERVED_SLUGS = ['page'] as const

/** Code-point length (Arabic diacritics counted separately, like Array.from). */
export function codePointLength(value: string): number {
  return Array.from(value).length
}

/**
 * Clean a tag title typed by an editor: trim, collapse whitespace, strip
 * leading `#` (and a trailing `#`), collapse spaces again.
 */
export function cleanTagTitle(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  let value = String(raw).replace(/\s+/g, ' ').trim()
  // Strip leading hashes and whitespace after them, and trailing hashes
  value = value.replace(/^(?:\s*#+)+\s*/u, '').replace(/\s*#+\s*$/u, '')
  return value.replace(/\s+/g, ' ').trim()
}

/**
 * Keys are search-normalized titles: blocks spelling duplicates such as
 * أخبار/اخبار and مدرسة/مدرسه.
 */
export function tagKeyFromTitle(title: string): string {
  return normalizeArabic(cleanTagTitle(title))
}

export type TagTitleValidation = {
  value: string
  key: string
  error?: string
}

export function validateTagTitle(raw: unknown): TagTitleValidation {
  const value = cleanTagTitle(raw)
  if (!value) {
    return { value, key: '', error: 'اسم الوسم مطلوب.' }
  }
  if (codePointLength(value) > MAX_TAG_TITLE_LENGTH) {
    return {
      value,
      key: tagKeyFromTitle(value),
      error: `اسم الوسم يجب ألا يتجاوز ${MAX_TAG_TITLE_LENGTH} حرفًا.`,
    }
  }
  const key = normalizeArabic(value)
  if (!key) {
    return { value, key, error: 'اسم الوسم يجب أن يحتوي على حروف أو أرقام.' }
  }
  return { value, key }
}

export function isReservedTagSlug(slug: string): boolean {
  return (TAG_RESERVED_SLUGS as readonly string[]).includes(slug.trim().toLowerCase())
}

/** Suggest the next free slug for tag create: base, base-2, base-3, ... */
export function nextAvailableTagSlug(
  base: string,
  existingSlugs: Iterable<string>,
  maxLength = 100,
): string {
  const taken = new Set<string>()
  for (const s of existingSlugs) taken.add(String(s))
  if (!taken.has(base)) return base
  for (let n = 2; n < 100000; n += 1) {
    const suffix = `-${n}`
    const trimmedBase = base.slice(0, Math.max(1, maxLength - suffix.length)).replace(/-+$/g, '')
    const candidate = `${trimmedBase}${suffix}`
    if (!taken.has(candidate)) return candidate
  }
  return `${base.slice(0, 90)}-${Date.now()}`
}

export function cleanAlias(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  return String(raw)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:\s*#+)+\s*/u, '')
    .replace(/\s*#+\s*$/u, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export type TagAliasProcessing = {
  aliases: string[]
  error?: string
}

/**
 * Trim, strip `#`, de-duplicate by normalized form, enforce max 10 aliases /
 * each max 40 code points. An alias equal to the tag key is redundant and dropped.
 */
export function processTagAliases(
  rawAliases: unknown,
  tagKey?: string,
): TagAliasProcessing {
  if (rawAliases === null || rawAliases === undefined) return { aliases: [] }
  const list = Array.isArray(rawAliases)
    ? rawAliases
    : typeof rawAliases === 'string'
      ? [rawAliases]
      : []
  const seen = new Set<string>()
  const normalizedKey = tagKey ? normalizeArabic(tagKey) : ''
  const aliases: string[] = []
  for (const item of list) {
    const cleaned = cleanAlias(item)
    if (!cleaned) continue
    if (codePointLength(cleaned) > MAX_TAG_ALIAS_LENGTH) {
      return {
        aliases,
        error: `كل كلمة مفتاحية بديلة يجب ألا تتجاوز ${MAX_TAG_ALIAS_LENGTH} حرفًا.`,
      }
    }
    const norm = normalizeArabic(cleaned)
    if (!norm) continue
    if (normalizedKey && norm === normalizedKey) continue
    if (seen.has(norm)) continue
    seen.add(norm)
    aliases.push(cleaned)
  }
  if (aliases.length > MAX_TAG_ALIASES) {
    return {
      aliases,
      error: `يمكن إضافة ${MAX_TAG_ALIASES} كلمات مفتاحية بديلة كحد أقصى.`,
    }
  }
  return { aliases }
}

/** True when the tag hub qualifies for indexing (docs/20 section 5.2). */
export function isTagPageIndexable(
  tag: { description?: string | null } | null | undefined,
  publishedCount: number,
): boolean {
  if (!tag) return false
  const hasDescription =
    typeof tag.description === 'string' && tag.description.trim().length > 0
  return hasDescription && Number(publishedCount) >= 3
}
