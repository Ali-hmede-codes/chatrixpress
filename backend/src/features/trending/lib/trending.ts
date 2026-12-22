/**
 * Pure editorial trending helpers (docs/22 section 2.2). No view/like/traffic
 * inputs: only editorial flags, pinned homepage list, dates, and injected `now`.
 */

export const TRENDING_WINDOW_HOURS = 48
export const TRENDING_HOME_LIMIT = 5
export const TRENDING_PAGE_SIZE = 10

export type TrendingArticle = {
  id: string | number
  _status?: string | null
  trending?: boolean | null
  trendingUntil?: string | number | Date | null
  publishedAt?: string | number | Date | null
  title?: string | null
  slug?: string | null
  updatedAt?: string | number | Date | null
}

export type TrendingResult<T extends TrendingArticle = TrendingArticle> = {
  pinned: T[]
  active: T[]
  combined: T[]
}

export function toValidDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value as string | number)
  return Number.isNaN(date.getTime()) ? null : date
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000)
}

/** Effective expiry: explicit trendingUntil or publishedAt + 48h. */
export function getTrendingExpiry(article: TrendingArticle): Date | null {
  const explicit = toValidDate(article.trendingUntil)
  if (explicit) return explicit
  const published = toValidDate(article.publishedAt)
  return published ? addHours(published, TRENDING_WINDOW_HOURS) : null
}

export function isPublished(article: TrendingArticle | null | undefined): boolean {
  return Boolean(article && article._status === 'published')
}

/**
 * Active when published, editorially flagged trending, publishedAt <= now, and
 * now <= (trendingUntil ?? publishedAt + 48h).
 */
export function isTrendingActive(
  article: TrendingArticle | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!article) return false
  if (article._status !== 'published') return false
  if (article.trending !== true) return false
  const published = toValidDate(article.publishedAt)
  if (!published || published.getTime() > now.getTime()) return false
  const expiry = getTrendingExpiry(article)
  if (!expiry) return false
  return now.getTime() <= expiry.getTime()
}

function byIdKey(article: TrendingArticle): string {
  return String(article.id)
}

function compareActive(a: TrendingArticle, b: TrendingArticle): number {
  const ea = getTrendingExpiry(a)?.getTime() ?? 0
  const eb = getTrendingExpiry(b)?.getTime() ?? 0
  if (eb !== ea) return eb - ea
  const pa = toValidDate(a.publishedAt)?.getTime() ?? 0
  const pb = toValidDate(b.publishedAt)?.getTime() ?? 0
  if (pb !== pa) return pb - pa
  return String(b.id).localeCompare(String(a.id))
}

function compareLatestPublished(a: TrendingArticle, b: TrendingArticle): number {
  const pa = toValidDate(a.publishedAt)?.getTime() ?? 0
  const pb = toValidDate(b.publishedAt)?.getTime() ?? 0
  if (pb !== pa) return pb - pa
  return String(b.id).localeCompare(String(a.id))
}

/**
 * Normalize the pinned list: published only, preserve order, drop duplicates,
 * cap at `limit` (default 5 for home; pass Infinity for /trending).
 */
export function cleanPinned<T extends TrendingArticle>(
  pinnedInput: Array<T | null | undefined>,
  limit: number = TRENDING_HOME_LIMIT,
): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const item of pinnedInput) {
    if (!item || !isPublished(item)) continue
    const key = byIdKey(item)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
    if (out.length >= limit) break
  }
  return out
}

/** Active-candidate list: active only, sorted, de-duplicated, optionally excluding ids. */
export function selectActiveTrending<T extends TrendingArticle>(
  candidates: Array<T | null | undefined>,
  now: Date = new Date(),
  options: { excludeIds?: Iterable<string | number>; limit?: number } = {},
): T[] {
  const excluded = new Set<string>()
  for (const id of options.excludeIds ?? []) excluded.add(String(id))
  const seen = new Set<string>()
  const active = (candidates || [])
    .filter((c): c is T => Boolean(c))
    .filter((c) => isTrendingActive(c, now))
    .filter((c) => {
      const key = byIdKey(c)
      if (excluded.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort(compareActive)
  return typeof options.limit === 'number' ? active.slice(0, options.limit) : active
}

/**
 * Homepage combined list: pinned published first (max 5), then active flagged
 * fill up to 5; if nothing, fallback to latest published (up to 5).
 */
export function selectHomepageTrending<T extends TrendingArticle>(input: {
  pinned?: Array<T | null | undefined>
  activeCandidates?: Array<T | null | undefined>
  fallbackCandidates?: Array<T | null | undefined>
  now?: Date
  limit?: number
}): TrendingResult<T> {
  const now = input.now ?? new Date()
  const limit = input.limit ?? TRENDING_HOME_LIMIT
  const pinned = cleanPinned(input.pinned ?? [], limit)
  const pinnedIds = pinned.map(byIdKey)
  const active = selectActiveTrending(input.activeCandidates ?? [], now, {
    excludeIds: pinnedIds,
    limit: Math.max(0, limit - pinned.length),
  })
  let combined = [...pinned, ...active]
  if (combined.length === 0) {
    const seen = new Set<string>()
    const fallback = (input.fallbackCandidates ?? [])
      .filter((c): c is T => Boolean(c) && isPublished(c))
      .filter((c) => {
        const published = toValidDate(c.publishedAt)
        if (published && published.getTime() > now.getTime()) return false
        const key = byIdKey(c)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .sort(compareLatestPublished)
      .slice(0, limit)
    combined = fallback
  }
  return { pinned, active, combined }
}

/**
 * /trending page list: pinned published (display order) + active flagged
 * (expiry desc, publishedAt desc), de-duplicated. Not capped to 5; caller paginates.
 */
export function selectTrendingPage<T extends TrendingArticle>(input: {
  pinned?: Array<T | null | undefined>
  activeCandidates?: Array<T | null | undefined>
  now?: Date
}): T[] {
  const now = input.now ?? new Date()
  const pinned = cleanPinned(input.pinned ?? [], Number.POSITIVE_INFINITY)
  const pinnedIds = pinned.map(byIdKey)
  const activeAll = selectActiveTrending(input.activeCandidates ?? [], now, {
    excludeIds: pinnedIds,
  })
  return [...pinned, ...activeAll]
}

export function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.trunc(page) : 1
  const start = (safePage - 1) * pageSize
  return items.slice(start, start + pageSize)
}
