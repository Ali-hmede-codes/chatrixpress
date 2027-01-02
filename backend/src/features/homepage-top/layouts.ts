export const HOMEPAGE_TOP_LAYOUT_KEYS = ['threeColumns', 'leadListCards', 'classic'] as const

export type HomepageTopLayoutKey = (typeof HOMEPAGE_TOP_LAYOUT_KEYS)[number]

export const HOMEPAGE_TOP_LAYOUT_OPTIONS: Array<{
  label: string
  value: HomepageTopLayoutKey
}> = [
  {
    value: 'threeColumns',
    label: 'ثلاثة أعمدة',
  },
  {
    value: 'leadListCards',
    label: 'خبر رئيسي وبطاقات',
  },
  {
    value: 'classic',
    label: 'كلاسيكي',
  },
]

/** Unknown/legacy values fall back to the three-column design. */
export function normalizeHomepageTopLayout(value: unknown): HomepageTopLayoutKey {
  return HOMEPAGE_TOP_LAYOUT_KEYS.includes(value as HomepageTopLayoutKey)
    ? (value as HomepageTopLayoutKey)
    : 'threeColumns'
}
