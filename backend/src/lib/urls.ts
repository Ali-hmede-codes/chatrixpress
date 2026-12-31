/**
 * Canonical URL builders for the Arabic press site (docs/07-seo-and-redirects.md).
 * Every path segment is percent-encoded with encodeURIComponent so canonical,
 * OG, JSON-LD, sitemap, internal links, and purge targets are byte-identical.
 */

import { slugifyArabic } from './arabic'

export const DEFAULT_SERVER_URL = 'http://localhost:3000'

export type ServerUrlEnv = string | undefined

/** Normalized base URL without trailing slash. */
export function getServerUrl(
  env: ServerUrlEnv = process.env.NEXT_PUBLIC_SERVER_URL,
): string {
  const raw = (env || DEFAULT_SERVER_URL).trim()
  return (raw || DEFAULT_SERVER_URL).replace(/\/+$/, '')
}

export function encodeSegment(segment: string | number): string {
  return encodeURIComponent(String(segment))
}

export function absoluteUrl(
  path: string,
  base: string = getServerUrl(),
): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalizedBase = base.replace(/\/+$/, '')
  if (!path || path === '/') return `${normalizedBase}/`
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${normalizedBase}${normalizedPath}`
}

export type ArticleRef = {
  id: string | number
  slug?: string | null
}

/** Canonical article path `/article/{id}/{encodedSlug}`. */
export function articlePath(article: ArticleRef): string {
  const id = String(article.id).trim()
  const slug = article.slug ? String(article.slug) : ''
  return slug
    ? `/article/${encodeSegment(id)}/${encodeSegment(slug)}`
    : `/article/${encodeSegment(id)}`
}

/**
 * Article number in an address segment, or null. Leading zeros are accepted
 * for lookup; the redirect to the canonical path removes them.
 */
export function articleIdFromSegment(segment: string): string | null {
  const match = /^0*([1-9]\d*)$/.exec(segment)
  return match ? match[1] : null
}

/**
 * Short article address `/{id}` for sharing and webhooks. It redirects to the
 * canonical `articlePath`, which stays the address for links and search engines.
 */
export function articleShortPath(id: string | number): string {
  return `/${encodeSegment(String(id).trim())}`
}

export type AuthorRef = {
  id: string | number
  name?: string | null
}

/** Canonical author slug derived from the current display name. */
export function authorSlug(name: string | null | undefined): string {
  return slugifyArabic(name, 'author')
}

/** Stable author base path without the name slug (used for redirects). */
export function authorBasePath(id: string | number): string {
  return `/author/${encodeSegment(id)}`
}

/** Canonical author path `/author/{id}/{encodedArabicSlug}`. */
export function authorPath(author: AuthorRef): string {
  const base = authorBasePath(author.id)
  const slug = authorSlug(author.name)
  return slug ? `${base}/${encodeSegment(slug)}` : base
}

/** Canonical author pagination path; page 1 is always the base path. */
export function authorPagePath(author: AuthorRef, page: number): string {
  const base = authorPath(author)
  return page > 1 ? `${base}/page/${Math.trunc(page)}` : base
}

/** Public staff directory path. */
export const AUTHORS_INDEX_PATH = '/authors'

export function categoryPathFromSlugs(slugs: string[]): string {
  const encoded = slugs.filter(Boolean).map(encodeSegment).join('/')
  return `/category/${encoded}`
}

export type CategoryLike = {
  slug: string
  parent?: string | number | { id: string | number } | null
  breadcrumbs?: Array<{ slug?: string }>
}

function parentIdOf(
  parent: CategoryLike['parent'],
): string | number | null {
  if (parent === null || parent === undefined) return null
  if (typeof parent === 'object') return parent.id ?? null
  return parent
}

export function categorySlugPath(
  category: CategoryLike,
  allCategories: CategoryLike[] = [],
): string[] {
  const byId = new Map<string, CategoryLike>()
  for (const c of allCategories) {
    const record = c as CategoryLike & { id?: string | number }
    if (record.id !== undefined) byId.set(String(record.id), c)
  }
  const path: string[] = [category.slug]
  let current: CategoryLike | undefined = category
  const seen = new Set<string>()
  const currentKey = String((category as CategoryLike & { id?: string | number }).id ?? 'self')
  seen.add(currentKey)
  let guard = 0
  while (current && guard < 64) {
    guard += 1
    const pid = parentIdOf(current.parent)
    if (pid === null || pid === undefined) break
    const key = String(pid)
    if (seen.has(key)) break
    seen.add(key)
    const parent = byId.get(key)
    if (!parent) break
    path.unshift(parent.slug)
    current = parent
  }
  return path
}

/** Canonical category path from root to node, e.g. `/category/أخبار/سياسة`. */
export function categoryPath(
  category: CategoryLike,
  allCategories: CategoryLike[] = [],
): string {
  return categoryPathFromSlugs(categorySlugPath(category, allCategories))
}

/** Category pagination path; page 1 is always the base path. */
export function categoryPagePath(
  category: CategoryLike,
  page: number,
  allCategories: CategoryLike[] = [],
): string {
  const base = categoryPath(category, allCategories)
  return page > 1 ? `${base}/page/${Math.trunc(page)}` : base
}

export function tagPath(slug: string): string {
  return `/tag/${encodeSegment(slug)}`
}

/** Tag pagination path; page 1 is always the base path. */
export function tagPagePath(slug: string, page: number): string {
  const base = tagPath(slug)
  return page > 1 ? `${base}/page/${Math.trunc(page)}` : base
}

/** Trending page path; page 1 (or omitted) is `/trending`. */
export function trendingPath(page?: number): string {
  if (!page || page <= 1) return '/trending'
  return `/trending/page/${Math.trunc(page)}`
}

/** Stories page path; page 1 (or omitted) is `/stories`. */
export function storiesPath(page?: number): string {
  if (!page || page <= 1) return '/stories'
  return `/stories/page/${Math.trunc(page)}`
}

export type PageLike = { slug: string }

/** Static page path `/{encodedSlug}`. */
export function pagePath(page: PageLike | string): string {
  const slug = typeof page === 'string' ? page : page.slug
  return `/${encodeSegment(slug)}`
}

export function searchPath(query?: string, page?: number): string {
  // Build with encodeURIComponent so spaces are `%20` (byte-identical to the
  // canonical URLs used elsewhere), not URLSearchParams' `+`.
  const parts: string[] = []
  if (query) parts.push(`q=${encodeURIComponent(query)}`)
  if (page && page > 1) parts.push(`page=${Math.trunc(page)}`)
  return parts.length > 0 ? `/search?${parts.join('&')}` : '/search'
}

export function categoryUrl(
  category: CategoryLike,
  allCategories: CategoryLike[] = [],
): string {
  return absoluteUrl(categoryPath(category, allCategories))
}

export type MediaLike = {
  url?: string | null
  alt?: string | null
  caption?: string | null
  width?: number | null
  height?: number | null
  sizes?: Record<string, { url?: string | null; width?: number | null; height?: number | null } | undefined> | null
}

/** Normalize Payload local-file URL to a root-relative path for next/image. */
export function relativeMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const value = String(url).trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value)
      return `${parsed.pathname}${parsed.search}`
    } catch {
      return value
    }
  }
  return value.startsWith('/') ? value : `/${value}`
}

/** Absolute media URL for metadata and JSON-LD. */
export function absoluteMediaUrl(
  media: MediaLike | null | undefined,
  preferredSize: 'og' | 'xlarge' | 'large' | 'medium' | 'small' | 'square' | 'thumbnail' | 'original' = 'original',
  base: string = getServerUrl(),
): string | null {
  if (!media) return null
  const sizeUrl = preferredSize !== 'original' ? media.sizes?.[preferredSize]?.url : null
  const relative = relativeMediaUrl(sizeUrl || media.url)
  return relative ? absoluteUrl(relative, base) : null
}

export type MediaSizeInfo = {
  url: string
  width?: number | null
  height?: number | null
}

export function pickMediaSize(
  media: MediaLike | null | undefined,
  preferredSize: string,
  base: string = getServerUrl(),
): MediaSizeInfo | null {
  if (!media) return null
  const size = media.sizes?.[preferredSize]
  const rawUrl = size?.url || media.url
  const relative = relativeMediaUrl(rawUrl)
  if (!relative) return null
  return {
    url: absoluteUrl(relative, base),
    width: size?.width ?? (size ? undefined : media.width),
    height: size?.height ?? (size ? undefined : media.height),
  }
}
