export const HOMEPAGE_TICKER_SOURCE_KEYS = [
  'both',
  'breakingOnly',
  'latestOnly',
] as const

export type HomepageTickerSource = (typeof HOMEPAGE_TICKER_SOURCE_KEYS)[number]

export const HOMEPAGE_TICKER_SOURCE_OPTIONS = [
  { value: 'both', label: 'الأخبار العاجلة + آخر المقالات' },
  { value: 'breakingOnly', label: 'الأخبار العاجلة فقط' },
  { value: 'latestOnly', label: 'آخر المقالات فقط' },
] satisfies Array<{ value: HomepageTickerSource; label: string }>

export function normalizeHomepageTickerSource(value: unknown): HomepageTickerSource {
  return typeof value === 'string' &&
    (HOMEPAGE_TICKER_SOURCE_KEYS as readonly string[]).includes(value)
    ? (value as HomepageTickerSource)
    : 'both'
}

export function tickerSourceVisibility(source: HomepageTickerSource): {
  showArticles: boolean
  showBreaking: boolean
  topBarLabel: 'آخر الأخبار' | 'الأخبار العاجلة'
} {
  return {
    showArticles: source !== 'breakingOnly',
    showBreaking: source !== 'latestOnly',
    topBarLabel: source === 'breakingOnly' ? 'الأخبار العاجلة' : 'آخر الأخبار',
  }
}
