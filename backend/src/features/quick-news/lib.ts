import { isSafeNavUrl } from '../../lib/validation'

export const QUICK_NEWS_TTL_HOURS = 24
export const QUICK_NEWS_HEADLINE_MAX_LENGTH = 220
export const QUICK_NEWS_URL_MAX_LENGTH = 500
const HOUR_MS = 60 * 60 * 1000

export type QuickNewsItem = {
  id: string
  title: string
  href: string | null
  /** When the headline was added; null for rows saved before this was recorded. */
  addedAt: string | null
}

function dateMs(value: unknown): number | null {
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : null
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime()
    return Number.isFinite(ms) ? ms : null
  }
  return null
}

/** True when a manual quick-news row is at least 24 hours old. */
export function isQuickNewsExpired(
  row: unknown,
  now: Date = new Date(),
  ttlHours: number = QUICK_NEWS_TTL_HOURS,
): boolean {
  if (!row || typeof row !== 'object') return false
  const addedAt = dateMs((row as { addedAt?: unknown }).addedAt)
  if (addedAt === null) return false
  const hours = Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : QUICK_NEWS_TTL_HOURS
  return now.getTime() - addedAt >= hours * HOUR_MS
}

/** Remove expired manual quick-news rows while keeping their order. */
export function filterActiveQuickNewsRows<T>(
  rows: T[],
  now: Date = new Date(),
  ttlHours: number = QUICK_NEWS_TTL_HOURS,
): T[] {
  if (!Array.isArray(rows)) return []
  return rows.filter((row) => !isQuickNewsExpired(row, now, ttlHours))
}

/** Newest-added rows first; equal/missing timestamps keep their relative order. */
export function sortQuickNewsNewestFirst<T extends Record<string, unknown>>(
  rows: T[],
): T[] {
  return (rows ?? [])
    .map((row, index) => ({
      row,
      index,
      time: dateMs(row?.addedAt) ?? 0,
    }))
    .sort((left, right) => right.time - left.time || left.index - right.index)
    .map((entry) => entry.row)
}

/**
 * Stamp new rows once and preserve the original timestamp when an existing row
 * is edited. Missing timestamps on older rows fall back to the current time.
 */
export function stampQuickNewsAddedAt<T extends Record<string, unknown>>(
  items: T[],
  previousItems: Array<Record<string, unknown>> = [],
  now: Date = new Date(),
): T[] {
  const previousById = new Map<string, Record<string, unknown>>()
  for (const row of previousItems ?? []) {
    if (row && (typeof row.id === 'string' || typeof row.id === 'number')) {
      previousById.set(String(row.id), row)
    }
  }
  return (items ?? []).map((item) => {
    if (!item || typeof item !== 'object') return item
    if (item.addedAt) return item
    const id = item.id
    const previous = id !== undefined ? previousById.get(String(id)) : undefined
    return {
      ...item,
      addedAt: previous?.addedAt ?? now.toISOString(),
    } as T
  })
}

/** Normalize manually managed ticker/breaking rows for public rendering. */
export function normalizeQuickNewsItems(
  rows: unknown,
  prefix: 'ticker' | 'breaking',
): QuickNewsItem[] {
  if (!Array.isArray(rows)) return []
  const items: Array<{ item: QuickNewsItem; time: number }> = []
  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== 'object') continue
    const record = row as {
      id?: unknown
      headline?: unknown
      url?: unknown
      addedAt?: unknown
    }
    if (record.addedAt && isQuickNewsExpired(record)) continue
    const title =
      typeof record.headline === 'string' ? record.headline.trim() : ''
    if (!title) continue
    const rawUrl = typeof record.url === 'string' ? record.url.trim() : ''
    const href = rawUrl && isSafeNavUrl(rawUrl) ? rawUrl : null
    const rowId =
      typeof record.id === 'string' || typeof record.id === 'number'
        ? String(record.id)
        : String(index)
    const time = dateMs(record.addedAt)
    items.push({
      item: {
        id: `${prefix}-${rowId}`,
        title,
        href,
        addedAt: time === null ? null : new Date(time).toISOString(),
      },
      time: time ?? 0,
    })
  }
  return items
    .sort((left, right) => right.time - left.time)
    .map((entry) => entry.item)
}
