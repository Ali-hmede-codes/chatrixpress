import { isValidSlug, MAX_SLUG_LENGTH } from './arabic'

/** Reserved slugs for tag hubs and category segments (pagination keyword). */
export const RESERVED_TAXONOMY_SLUGS = ['page'] as const

/** Reserved top-level slugs for static pages (docs/04 section 8). */
export const RESERVED_PAGE_SLUGS = [
  'article',
  'articles',
  'category',
  'tag',
  'tags',
  'trending',
  'stories',
  'search',
  'admin',
  'api',
  'next',
  '_next',
  'sitemap.xml',
  'news-sitemap.xml',
  'robots.txt',
  'favicon.ico',
  'page',
] as const

export function isReservedSlug(
  slugInput: string | null | undefined,
  list: readonly string[],
): boolean {
  const slug = String(slugInput ?? '').trim().toLowerCase()
  return list.includes(slug)
}

/** Trim an admin-entered slug without altering its Arabic letters. */
export function cleanManualSlug(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Append `-2`, `-3`, ... while keeping the total length within maxLength. */
export function withNumericSuffix(base: string, n: number, maxLength: number = MAX_SLUG_LENGTH): string {
  const suffix = `-${n}`
  const trimmed = base.slice(0, Math.max(1, maxLength - suffix.length)).replace(/-+$/g, '')
  return `${trimmed || 'news'}${suffix}`
}

/**
 * Return base when free, otherwise base-2, base-3, ... (used for tags on
 * create and for generated category/page slugs).
 */
export async function findAvailableSlug(
  base: string,
  exists: (candidate: string) => Promise<boolean>,
  maxLength: number = MAX_SLUG_LENGTH,
): Promise<string> {
  const safeBase = base.slice(0, maxLength).replace(/-+$/g, '') || 'news'
  if (!(await exists(safeBase))) return safeBase
  for (let n = 2; n < 100000; n += 1) {
    const candidate = withNumericSuffix(safeBase, n, maxLength)
    if (!(await exists(candidate))) return candidate
  }
  return withNumericSuffix(safeBase, Date.now(), maxLength)
}

export type ManualSlugCheck =
  | { ok: true; slug: string }
  | { ok: false; error: string }

/** Validate an explicitly supplied slug (format + reserved words). */
export function validateManualSlug(
  value: unknown,
  options: { reserved?: readonly string[]; label?: string } = {},
): ManualSlugCheck {
  const slug = cleanManualSlug(value)
  const label = options.label ?? 'الرابط المختصر'
  if (!slug) return { ok: false, error: `${label} مطلوب.` }
  if (!isValidSlug(slug)) {
    return {
      ok: false,
      error: `${label} غير صالح: استخدم حروفًا عربية أو لاتينية وأرقامًا وشرطات مفردة فقط (بدون مسافات، وبحد أقصى 100 حرف).`,
    }
  }
  if (options.reserved && isReservedSlug(slug, options.reserved)) {
    return { ok: false, error: `${label} محجوز ولا يمكن استخدامه: ${slug}` }
  }
  return { ok: true, slug }
}
