import type { QuickNewsItem } from './lib'

/** Settings and row selection for the homepage "على مدار الساعة" box (ADR-0032). */

export const TICKER_TITLE_DEFAULT = 'على مدار الساعة'
export const TICKER_TITLE_MAX_LENGTH = 40
export const TICKER_LIMIT_MIN = 3
export const TICKER_LIMIT_MAX = 12
export const TICKER_LIMIT_DEFAULT = 8

export const TICKER_STYLE_OPTIONS = [
  { value: 'timeline', label: 'خط زمني: نقاط على خط بجانب الأخبار' },
  { value: 'box', label: 'صندوق: إطار وعنوان بخلفية ملوّنة' },
  { value: 'simple', label: 'بسيط: قائمة بفواصل خفيفة' },
] as const

export const TICKER_ORDER_OPTIONS = [
  { value: 'breakingFirst', label: 'الأخبار العاجلة أولًا، ثم الباقي' },
  { value: 'newestFirst', label: 'الأحدث أولًا حسب الوقت' },
] as const

export type TickerStyle = (typeof TICKER_STYLE_OPTIONS)[number]['value']
export type TickerOrder = (typeof TICKER_ORDER_OPTIONS)[number]['value']

export type TickerSettings = {
  enabled: boolean
  title: string
  style: TickerStyle
  order: TickerOrder
  limit: number
  highlightBreaking: boolean
  showTime: boolean
}

function optionValue<T extends string>(
  options: ReadonlyArray<{ value: T }>,
  value: unknown,
): T {
  return (options.find((option) => option.value === value) ?? options[0]!).value
}

/** Read the box settings from the homepage global; missing values use defaults. */
export function readTickerSettings(
  homepage: Record<string, unknown> | null | undefined,
): TickerSettings {
  const title = typeof homepage?.tickerTitle === 'string' ? homepage.tickerTitle.trim() : ''
  const limit =
    typeof homepage?.tickerLimit === 'number' && Number.isFinite(homepage.tickerLimit)
      ? Math.trunc(homepage.tickerLimit)
      : TICKER_LIMIT_DEFAULT
  return {
    enabled: homepage?.tickerEnabled !== false,
    title: title || TICKER_TITLE_DEFAULT,
    style: optionValue(TICKER_STYLE_OPTIONS, homepage?.tickerStyle),
    order: optionValue(TICKER_ORDER_OPTIONS, homepage?.tickerOrder),
    limit: Math.min(TICKER_LIMIT_MAX, Math.max(TICKER_LIMIT_MIN, limit)),
    highlightBreaking: homepage?.tickerHighlightBreaking !== false,
    showTime: homepage?.tickerShowTime !== false,
  }
}

export type TickerEntry<T> =
  | { kind: 'headline'; item: QuickNewsItem; breaking: boolean; time: number }
  | { kind: 'article'; article: T; breaking: boolean; time: number }

function timeOf(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
    return null
  }
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

/**
 * Merge manual headlines, breaking or normal, with articles, order them and cut the list.
 * A headline saved before times were recorded counts as the newest one.
 */
export function selectTickerEntries<
  T extends { id?: unknown; title?: unknown; publishedAt?: unknown },
>({
  headlines,
  articles,
  breakingIds,
  order,
  limit,
}: {
  headlines: QuickNewsItem[]
  articles: T[]
  breakingIds: Array<string | number>
  order: TickerOrder
  limit: number
}): Array<TickerEntry<T>> {
  const breakingSet = new Set(breakingIds.map(String))
  const seen = new Set<string>()
  const entries: Array<TickerEntry<T>> = headlines.map((item) => ({
    kind: 'headline',
    item,
    breaking: item.breaking,
    time: timeOf(item.addedAt) ?? Number.MAX_SAFE_INTEGER,
  }))
  for (const article of articles) {
    if (!article?.id || !article.title || seen.has(String(article.id))) continue
    seen.add(String(article.id))
    entries.push({
      kind: 'article',
      article,
      breaking: breakingSet.has(String(article.id)),
      time: timeOf(article.publishedAt) ?? 0,
    })
  }
  return entries
    .sort((left, right) => {
      if (order === 'breakingFirst' && left.breaking !== right.breaking) {
        return left.breaking ? -1 : 1
      }
      return right.time - left.time
    })
    .slice(0, limit)
}
