/**
 * Pure trending helpers (docs/22 section 2.2, ADR-0034). No view/like/traffic
 * inputs: only editorial choices, dates, topics, and injected `now`.
 */

export const TRENDING_WINDOW_HOURS = 48
export const TRENDING_HOME_LIMIT = 5
export const TRENDING_PAGE_SIZE = 10

/** Articles older than this only top up a short automatic list. */
export const TRENDING_AUTO_DAYS = 7
export const TRENDING_AUTO_MAX = 20
/** Enough for the homepage section after skipping the eight stories above it. */
export const TRENDING_AUTO_MIN = TRENDING_HOME_LIMIT + 8

/** The first option is the default for new and existing sites. */
export const TRENDING_MODE_OPTIONS = [
  { value: 'mixed', label: 'يدوي ثم تلقائي: اختياراتك أولًا والباقي يكتمل وحده' },
  { value: 'auto', label: 'تلقائي فقط: الموقع يختار وحده' },
  { value: 'manual', label: 'يدوي فقط: اختياراتك وحدها' },
] as const

export type TrendingMode = (typeof TRENDING_MODE_OPTIONS)[number]['value']

export function normalizeTrendingMode(value: unknown): TrendingMode {
  return TRENDING_MODE_OPTIONS.find((option) => option.value === value)?.value ?? 'mixed'
}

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

/** Extra fields the automatic ranking reads; relations may be ids or documents. */
export type TrendingCandidate = TrendingArticle & {
  breaking?: boolean | null
  featured?: boolean | null
  category?: unknown
  tags?: unknown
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

/** Published now: not a draft, and not dated in the future. */
function isLive(article: TrendingArticle | null | undefined, now: Date): boolean {
  if (!article || article._status !== 'published') return false
  const published = toValidDate(article.publishedAt)
  return published !== null && published.getTime() <= now.getTime()
}

/**
 * Active when published, editorially flagged trending, publishedAt <= now, and
 * now <= (trendingUntil ?? publishedAt + 48h).
 */
export function isTrendingActive(
  article: TrendingArticle | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!article || article.trending !== true || !isLive(article, now)) return false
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
 * Normalize the pinned list: published only, preserve order, drop duplicates.
 */
export function cleanPinned<T extends TrendingArticle>(
  pinnedInput: Array<T | null | undefined>,
  now: Date = new Date(),
): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const item of pinnedInput) {
    if (!item || !isLive(item, now)) continue
    const key = byIdKey(item)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

/** Active-candidate list: active only, sorted, de-duplicated, optionally excluding ids. */
export function selectActiveTrending<T extends TrendingArticle>(
  candidates: Array<T | null | undefined>,
  now: Date = new Date(),
  options: { excludeIds?: Iterable<string | number> } = {},
): T[] {
  const excluded = new Set<string>()
  for (const id of options.excludeIds ?? []) excluded.add(String(id))
  const seen = new Set<string>()
  return (candidates || [])
    .filter((c): c is T => Boolean(c))
    .filter((c) => isTrendingActive(c, now))
    .filter((c) => {
      const key = byIdKey(c)
      if (excluded.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort(compareActive)
}

/** Hand-picked list: pins in their saved order, then active flagged articles. */
export function selectManualTrending<T extends TrendingArticle>(input: {
  pinned?: Array<T | null | undefined>
  flagged?: Array<T | null | undefined>
  now?: Date
}): T[] {
  const now = input.now ?? new Date()
  const pinned = cleanPinned(input.pinned ?? [], now)
  return [
    ...pinned,
    ...selectActiveTrending(input.flagged ?? [], now, { excludeIds: pinned.map(byIdKey) }),
  ]
}

/**
 * An editor's end time has passed, so the article must not return on its own.
 * Flagged articles without an end time end after the default 48 hours.
 */
function hasTrendingEnded(article: TrendingArticle, now: Date): boolean {
  if (!toValidDate(article.trendingUntil) && article.trending !== true) return false
  const expiry = getTrendingExpiry(article)
  return expiry !== null && now.getTime() > expiry.getTime()
}

const HOUR_MS = 60 * 60 * 1000
/** An article loses half its score every day. */
const HALF_LIFE_HOURS = 24
/** Added to 1 and multiplied by freshness, so an old story never outranks on a flag alone. */
const BOOST = {
  breaking: 0.5,
  featured: 0.35,
  perTagArticle: 0.15,
  tagMax: 0.6,
  perCategoryArticle: 0.03,
  categoryMax: 0.15,
}

function relationKey(value: unknown): string | null {
  const id = value && typeof value === 'object' ? (value as { id?: unknown }).id : value
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}

function relationKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(relationKey).filter((key): key is string => key !== null))]
}

function countKeys(keys: string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1)
  return counts
}

/**
 * Automatic list from signals already stored with the articles: how new it is,
 * breaking, featured, and how many other articles of the last 48 hours share
 * one of its tags or its category. Articles of the last week are ranked by
 * score; older ones only follow, newest first, while the list is short.
 */
export function rankAutomaticTrending<T extends TrendingCandidate>(
  candidates: Array<T | null | undefined>,
  now: Date = new Date(),
  excludeIds: Iterable<string | number> = [],
): T[] {
  const byId = new Map<string, T>()
  for (const item of candidates) {
    if (item && isLive(item, now) && !byId.has(byIdKey(item))) byId.set(byIdKey(item), item)
  }
  const live = [...byId.values()]
  const ageHours = (article: T) =>
    (now.getTime() - (toValidDate(article.publishedAt)?.getTime() ?? 0)) / HOUR_MS
  const isRecent = (article: T) => ageHours(article) <= TRENDING_WINDOW_HOURS

  // Hand-picked articles still count here: their topic is busy either way.
  const recent = live.filter(isRecent)
  const tagCounts = countKeys(recent.flatMap((article) => relationKeys(article.tags)))
  const categoryCounts = countKeys(
    recent.map((article) => relationKey(article.category)).filter((key) => key !== null),
  )

  const score = (article: T): number => {
    const self = isRecent(article) ? 1 : 0
    const others = (counts: Map<string, number>, key: string) => (counts.get(key) ?? self) - self
    const tagOthers = Math.max(
      0,
      ...relationKeys(article.tags).map((key) => others(tagCounts, key)),
    )
    const category = relationKey(article.category)
    const categoryOthers = category === null ? 0 : others(categoryCounts, category)
    const boost =
      (article.breaking ? BOOST.breaking : 0) +
      (article.featured ? BOOST.featured : 0) +
      Math.min(BOOST.tagMax, tagOthers * BOOST.perTagArticle) +
      Math.min(BOOST.categoryMax, categoryOthers * BOOST.perCategoryArticle)
    return 0.5 ** (ageHours(article) / HALF_LIFE_HOURS) * (1 + boost)
  }

  const excluded = new Set(Array.from(excludeIds, String))
  const eligible = live.filter(
    (article) => !excluded.has(byIdKey(article)) && !hasTrendingEnded(article, now),
  )
  const isFresh = (article: T) => ageHours(article) <= TRENDING_AUTO_DAYS * 24
  const fresh = eligible
    .filter(isFresh)
    .map((article) => ({ article, score: score(article) }))
    .sort((a, b) => b.score - a.score || compareLatestPublished(a.article, b.article))
    .map((entry) => entry.article)
    .slice(0, TRENDING_AUTO_MAX)
  const older = eligible
    .filter((article) => !isFresh(article))
    .sort(compareLatestPublished)
    .slice(0, Math.max(0, TRENDING_AUTO_MIN - fresh.length))
  return [...fresh, ...older]
}

/** Apply the admin's mode. The two lists never share an article. */
export function selectTrending<T extends TrendingArticle, C extends TrendingCandidate>(input: {
  mode: TrendingMode
  pinned?: Array<T | null | undefined>
  flagged?: Array<T | null | undefined>
  candidates?: Array<C | null | undefined>
  now?: Date
}): { manual: T[]; automatic: C[] } {
  const now = input.now ?? new Date()
  const manual = input.mode === 'auto' ? [] : selectManualTrending({ ...input, now })
  const automatic =
    input.mode === 'manual'
      ? []
      : rankAutomaticTrending(input.candidates ?? [], now, manual.map(byIdKey))
  return { manual, automatic }
}

/**
 * Homepage section: manual picks first, then automatic ones. Automatic picks
 * already shown at the top of the page are used only when nothing else is left.
 */
export function selectHomepageTrending<T extends TrendingArticle>(input: {
  manual: T[]
  automatic: T[]
  shownIds?: Iterable<string | number>
  limit?: number
}): T[] {
  const shown = new Set(Array.from(input.shownIds ?? [], String))
  const isShown = (article: T) => shown.has(byIdKey(article))
  return [
    ...input.manual,
    ...input.automatic.filter((article) => !isShown(article)),
    ...input.automatic.filter(isShown),
  ].slice(0, input.limit ?? TRENDING_HOME_LIMIT)
}

export function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.trunc(page) : 1
  const start = (safePage - 1) * pageSize
  return items.slice(start, start + pageSize)
}
