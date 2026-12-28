import { relativeMediaUrl, type MediaLike } from '../../lib/urls'
import { isSafeNavUrl } from '../../lib/validation'
import { parseUploadedVideo, parseVideoUrl, type ParsedVideo } from '../../lib/video'

export const QUICK_NEWS_TTL_HOURS = 24
export const QUICK_NEWS_HEADLINE_MAX_LENGTH = 220
export const QUICK_NEWS_URL_MAX_LENGTH = 500
const HOUR_MS = 60 * 60 * 1000

export type QuickNewsMedia =
  | { type: 'image'; image: MediaLike }
  /** `linked`: the headline's own link is the video, not an uploaded file. */
  | { type: 'video'; video: ParsedVideo; linked: boolean }

export type QuickNewsItem = {
  id: string
  title: string
  /** Null without a link, and when the link is the video itself. */
  href: string | null
  /** False for a normal headline that must not carry the «عاجل» label. */
  breaking: boolean
  media: QuickNewsMedia | null
  /** When the headline was added; null for rows saved before this was recorded. */
  addedAt: string | null
}

/** Rows saved before the choice existed were all breaking. */
export function isBreakingQuickNews(row: { breaking?: unknown }): boolean {
  return row.breaking !== false
}

/**
 * The one image or video of a headline. Needs the row read with depth 1. A
 * YouTube, Vimeo or direct video link counts as a video unless a file was
 * uploaded.
 */
export function quickNewsMedia(row: {
  image?: unknown
  video?: unknown
  url?: unknown
}): QuickNewsMedia | null {
  const uploaded = parseUploadedVideo(row.video)
  if (uploaded) return { type: 'video', video: uploaded, linked: false }
  const image = row.image && typeof row.image === 'object' ? (row.image as MediaLike) : null
  if (image && relativeMediaUrl(image.url)) return { type: 'image', image }
  const linked = parseVideoUrl(row.url)
  return linked ? { type: 'video', video: linked, linked: true } : null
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
      breaking?: unknown
      image?: unknown
      video?: unknown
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
    const media = quickNewsMedia(record)
    items.push({
      item: {
        id: `${prefix}-${rowId}`,
        title,
        href: media?.type === 'video' && media.linked ? null : href,
        breaking: isBreakingQuickNews(record),
        media,
        addedAt: time === null ? null : new Date(time).toISOString(),
      },
      time: time ?? 0,
    })
  }
  return items
    .sort((left, right) => right.time - left.time)
    .map((entry) => entry.item)
}
