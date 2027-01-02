/**
 * Every place an ad can appear. Pure module: shared by the admin map, the
 * collections, the public pages and the tests. A new key also needs a
 * migration (database enum), a spot in the page, and a line in AD_PAGE_MAPS.
 */

export type AdPage = 'home' | 'article'

export type AdPosition = {
  page: AdPage
  label: string
  hint: string
  /** Best image size, shown to the admin. */
  bestSize: string
  /** Height kept free for a network ad before it arrives, so text never jumps. */
  height: { desktop: number; mobile: number }
  /** `sizes` of the ad image: the widest it can be drawn. */
  imageSizes: string
  /** Own ads here also show in the article panel (`@panel`), never network ads. */
  inPanel?: true
}

/** Keeps "970×90" in that order inside Arabic text. */
export const ltr = (value: string) => `\u2066${value}\u2069`

const WIDE = '(max-width: 1216px) 100vw, 1168px'
const STORY = '(max-width: 800px) 100vw, 768px'

export const AD_POSITIONS = {
  home_top: {
    page: 'home',
    label: 'أعلى الصفحة',
    hint: 'تحت الترويسة مباشرة',
    bestSize: ltr('970×90'),
    height: { desktop: 90, mobile: 100 },
    imageSizes: WIDE,
  },
  home_after_top: {
    page: 'home',
    label: 'بعد أبرز الأخبار',
    hint: 'بين أبرز الأخبار و«رائج الآن»',
    bestSize: ltr('970×250'),
    height: { desktop: 250, mobile: 250 },
    imageSizes: WIDE,
  },
  home_sections_1: {
    page: 'home',
    label: 'بعد القسم الأول',
    hint: 'بين القسمين الأول والثاني',
    bestSize: ltr('970×250'),
    height: { desktop: 250, mobile: 250 },
    imageSizes: WIDE,
  },
  home_sections_2: {
    page: 'home',
    label: 'بعد القسم الثالث',
    hint: 'في وسط الأقسام',
    bestSize: ltr('970×250'),
    height: { desktop: 250, mobile: 250 },
    imageSizes: WIDE,
  },
  home_bottom: {
    page: 'home',
    label: 'آخر الصفحة',
    hint: 'بعد كل الأقسام',
    bestSize: ltr('970×250'),
    height: { desktop: 250, mobile: 250 },
    imageSizes: WIDE,
  },
  article_top: {
    page: 'article',
    label: 'أعلى المقال',
    hint: 'قبل العنوان',
    inPanel: true,
    bestSize: ltr('970×90'),
    height: { desktop: 90, mobile: 100 },
    imageSizes: WIDE,
  },
  article_before_body: {
    page: 'article',
    label: 'قبل النص',
    hint: 'بين الصورة ونص المقال',
    inPanel: true,
    bestSize: ltr('728×90'),
    height: { desktop: 90, mobile: 100 },
    imageSizes: STORY,
  },
  article_in_body_1: {
    page: 'article',
    label: 'داخل النص 1',
    hint: 'بعد الفقرة الثالثة تقريبًا',
    inPanel: true,
    bestSize: ltr('728×250'),
    height: { desktop: 280, mobile: 280 },
    imageSizes: STORY,
  },
  article_in_body_2: {
    page: 'article',
    label: 'داخل النص 2',
    hint: 'بعد الفقرة الثامنة، في المقالات الطويلة فقط',
    inPanel: true,
    bestSize: ltr('728×250'),
    height: { desktop: 280, mobile: 280 },
    imageSizes: STORY,
  },
  article_after_body: {
    page: 'article',
    label: 'بعد النص',
    hint: 'مباشرة تحت نهاية المقال',
    inPanel: true,
    bestSize: ltr('728×250'),
    height: { desktop: 280, mobile: 280 },
    imageSizes: STORY,
  },
  article_rail: {
    page: 'article',
    label: 'العمود الجانبي',
    hint: 'بجانب المقال، وتحته على الهاتف',
    bestSize: `${ltr('300×250')} أو ${ltr('300×600')}`,
    height: { desktop: 250, mobile: 250 },
    imageSizes: '(max-width: 1120px) 100vw, 320px',
  },
  article_bottom: {
    page: 'article',
    label: 'آخر صفحة المقال',
    hint: 'بعد المقالات ذات الصلة',
    bestSize: ltr('970×250'),
    height: { desktop: 250, mobile: 250 },
    imageSizes: WIDE,
  },
} as const satisfies Record<string, AdPosition>

export type AdPositionKey = keyof typeof AD_POSITIONS

export const AD_POSITION_KEYS = Object.keys(AD_POSITIONS) as AdPositionKey[]

export function isAdPositionKey(value: unknown): value is AdPositionKey {
  return typeof value === 'string' && Object.hasOwn(AD_POSITIONS, value)
}

export const AD_PAGE_LABELS: Record<AdPage, string> = {
  home: 'الصفحة الرئيسية',
  article: 'صفحة المقال',
}

export const AD_POSITION_OPTIONS = AD_POSITION_KEYS.map((value) => ({
  value,
  label: `${AD_PAGE_LABELS[AD_POSITIONS[value].page]}: ${AD_POSITIONS[value].label}`,
}))

/** Rows of the clickable page maps in the admin, in reading order. */
export type AdMapRow = { block: string; tall?: boolean } | { slot: AdPositionKey }

export const AD_PAGE_MAPS: Record<AdPage, { main: AdMapRow[]; side?: AdMapRow[] }> = {
  home: {
    main: [
      { block: 'الترويسة' },
      { slot: 'home_top' },
      { block: 'أبرز الأخبار', tall: true },
      { slot: 'home_after_top' },
      { block: 'رائج الآن' },
      { block: 'القسم الأول' },
      { slot: 'home_sections_1' },
      { block: 'القسمان الثاني والثالث' },
      { slot: 'home_sections_2' },
      { block: 'بقية الأقسام' },
      { slot: 'home_bottom' },
    ],
  },
  article: {
    main: [
      { slot: 'article_top' },
      { block: 'العنوان والصورة', tall: true },
      { slot: 'article_before_body' },
      { block: 'نص المقال' },
      { slot: 'article_in_body_1' },
      { block: 'نص المقال' },
      { slot: 'article_in_body_2' },
      { block: 'نص المقال' },
      { slot: 'article_after_body' },
      { block: 'الكاتب ومقالات أخرى' },
      { slot: 'article_bottom' },
    ],
    side: [{ slot: 'article_rail' }],
  },
}

type BlockLike = { type?: unknown; children?: unknown }

/**
 * Where ads go inside the story: after which top-level blocks. Only written
 * paragraphs count, and there is always text after an ad.
 */
export function bodyAdIndexes(blocks: unknown): { first: number | null; second: number | null } {
  const paragraphs = (Array.isArray(blocks) ? (blocks as BlockLike[]) : []).flatMap(
    (block, index) =>
      block?.type === 'paragraph' && Array.isArray(block.children) && block.children.length > 0
        ? [index]
        : [],
  )
  const count = paragraphs.length
  return {
    first: count >= 2 ? paragraphs[Math.min(3, Math.floor(count / 2)) - 1] : null,
    second: count >= 7 ? paragraphs[Math.min(8, count - 1) - 1] : null,
  }
}
