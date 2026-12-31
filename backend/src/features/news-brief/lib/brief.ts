import { isSafeNavUrl } from '../../../lib/validation'
import {
  isBreakingQuickNews,
  isQuickNewsExpired,
  sortQuickNewsNewestFirst,
} from '../../quick-news/lib'
import { createWordMatcher } from './match'
import { normalizeBriefInterval } from './schedule'

export const BRIEF_TITLE = 'موجز الأخبار'
export const BRIEF_ITEMS_MIN = 1
export const BRIEF_ITEMS_MAX = 20
export const BRIEF_ITEMS_DEFAULT = 10

/** One line of a brief: a copy, so it stays the same after the headline is gone. */
export type BriefItem = {
  /** Row id in the breaking news list. */
  id: string
  headline: string
  url: string | null
  addedAt: string | null
}

export const BRIEF_POSITION_OPTIONS = [
  { value: 'top', label: 'أعلى الصفحة، قبل الأخبار الرئيسية' },
  { value: 'afterTop', label: 'بعد الأخبار الرئيسية' },
  { value: 'afterTrending', label: 'بعد «رائج الآن»' },
  { value: 'afterSection', label: 'بعد قسم تصنيف أختاره' },
  { value: 'bottom', label: 'بعد كل الأقسام' },
] as const

export type BriefPosition = (typeof BRIEF_POSITION_OPTIONS)[number]['value']

export type BriefSettings = {
  enabled: boolean
  words: string[]
  intervalHours: number
  maxItems: number
  position: BriefPosition
  afterCategory: string | null
  sendWebhook: boolean
}

function relationKey(value: unknown): string | null {
  const id = value && typeof value === 'object' ? (value as { id?: unknown }).id : value
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}

/** Read the settings global; missing values use the defaults, and «off» wins. */
export function readBriefSettings(doc: Record<string, unknown> | null | undefined): BriefSettings {
  const maxItems = Number(doc?.maxItems ?? BRIEF_ITEMS_DEFAULT)
  const position = BRIEF_POSITION_OPTIONS.find((option) => option.value === doc?.position)
  return {
    enabled: doc?.enabled === true,
    words: Array.isArray(doc?.words)
      ? doc.words.filter((word): word is string => typeof word === 'string')
      : [],
    intervalHours: normalizeBriefInterval(doc?.interval),
    maxItems: Number.isFinite(maxItems)
      ? Math.min(BRIEF_ITEMS_MAX, Math.max(BRIEF_ITEMS_MIN, Math.trunc(maxItems)))
      : BRIEF_ITEMS_DEFAULT,
    position: position?.value ?? 'afterTop',
    afterCategory: relationKey(doc?.afterCategory),
    sendWebhook: doc?.sendWebhook === true,
  }
}

/**
 * Where the section goes. A chosen category section that is not on the page
 * (deleted, hidden or empty) puts the brief before the sections instead of
 * making it disappear.
 */
export function resolveBriefPosition(
  settings: Pick<BriefSettings, 'position' | 'afterCategory'>,
  shownCategoryIds: Array<string | number>,
): BriefPosition {
  if (settings.position !== 'afterSection') return settings.position
  return shownCategoryIds.some((id) => String(id) === settings.afterCategory)
    ? 'afterSection'
    : 'afterTrending'
}

/**
 * Items for a new brief, newest first: «عاجل» only, matching the words, and not
 * in an earlier brief. Items over the limit are left for the next brief.
 */
export function selectBriefItems({
  rows,
  words,
  usedIds,
  maxItems,
  now = new Date(),
}: {
  rows: unknown
  words: string[]
  usedIds: Iterable<string>
  maxItems: number
  now?: Date
}): BriefItem[] {
  const used = new Set(usedIds)
  const matches = createWordMatcher(words)
  const records = (Array.isArray(rows) ? rows : []).filter(
    (row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object',
  )
  return sortQuickNewsNewestFirst(records)
    .flatMap((row): BriefItem[] => {
      const id = relationKey(row)
      const headline = typeof row.headline === 'string' ? row.headline.trim() : ''
      if (!id || !headline || used.has(id)) return []
      if (!isBreakingQuickNews(row) || isQuickNewsExpired(row, now) || !matches(headline)) return []
      const url = typeof row.url === 'string' ? row.url.trim() : ''
      const addedAt = row.addedAt ? new Date(row.addedAt as string) : null
      return [
        {
          id,
          headline,
          url: url && isSafeNavUrl(url) ? url : null,
          addedAt: addedAt && !Number.isNaN(addedAt.getTime()) ? addedAt.toISOString() : null,
        },
      ]
    })
    .slice(0, maxItems)
}

/** Items of a stored brief; anything malformed is dropped. */
export function readBriefItems(value: unknown): BriefItem[] {
  return (Array.isArray(value) ? value : []).filter(
    (item): item is BriefItem =>
      Boolean(item) && typeof item.id === 'string' && typeof item.headline === 'string',
  )
}

export function briefCountLabel(count: number): string {
  if (count === 1) return 'خبر واحد'
  if (count === 2) return 'خبران'
  return count <= 10 ? `${count} أخبار` : `${count} خبرًا`
}
