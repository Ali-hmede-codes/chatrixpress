export const HOMEPAGE_TOP_LAYOUT_KEYS = ['classic', 'leadListCards'] as const

export type HomepageTopLayoutKey = (typeof HOMEPAGE_TOP_LAYOUT_KEYS)[number]

export const HOMEPAGE_TOP_LAYOUT_OPTIONS: Array<{
  label: string
  value: HomepageTopLayoutKey
}> = [
  {
    value: 'leadListCards',
    label: 'جديد: الخبر الرئيسي + قائمة أخبار أخرى + بطاقات',
  },
  {
    value: 'classic',
    label: 'الكلاسيكي: الخبر الرئيسي + شريط على مدار الساعة + أخبار أخرى',
  },
]

/** Unknown/legacy values fall back to the reference lead-list design. */
export function normalizeHomepageTopLayout(value: unknown): HomepageTopLayoutKey {
  return HOMEPAGE_TOP_LAYOUT_KEYS.includes(value as HomepageTopLayoutKey)
    ? (value as HomepageTopLayoutKey)
    : 'leadListCards'
}
