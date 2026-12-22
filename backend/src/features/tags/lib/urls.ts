export { tagPath, tagPagePath } from '../../../lib/urls'
export { isTagPageIndexable } from './key'

/** Parse a tag slug route param; returns null for empty/malformed values. */
export function parseTagSlugParam(value: string | string[] | null | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') return null
  let slug: string
  try {
    // Next 16 dynamic route params are percent-encoded for Arabic slugs.
    slug = decodeURIComponent(raw).trim()
  } catch {
    return null
  }
  if (!slug || slug.length > 100) return null
  return slug
}
