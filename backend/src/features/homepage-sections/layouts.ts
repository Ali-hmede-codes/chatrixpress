/**
 * Homepage category-section designs (owner reference designs, 19 Dec 2026).
 * The existing `cards` grid stays the default; the next six keys map one-to-one
 * to the reference screenshots, and the ten from `storyCards` on are the open
 * story designs (ADR-0042). Each can be selected per section in the homepage
 * global. Keep this registry free of server/Payload imports.
 */

export const HOMEPAGE_SECTION_LAYOUT_KEYS = [
  'cards',
  'featureListCards',
  'mixedMedia',
  'pressPanels',
  'videoMosaic',
  'documentary',
  'podcastCarousel',
  'storyCards',
  'storySlider',
  'cardSlider',
  'specialFile',
  'opinion',
  'storyRows',
  'longReads',
  'videoStage',
  'numberedList',
  'newsGrid',
] as const

export type HomepageSectionLayoutKey = (typeof HOMEPAGE_SECTION_LAYOUT_KEYS)[number]

export type HomepageSectionLayoutDefinition = {
  key: HomepageSectionLayoutKey
  labelAr: string
  descriptionAr: string
  /** Fixed article count for this design; null means the admin `limit` field is used. */
  autoItems: number | null
}

export const HOMEPAGE_SECTION_LAYOUTS: Record<
  HomepageSectionLayoutKey,
  HomepageSectionLayoutDefinition
> = {
  cards: {
    key: 'cards',
    labelAr: 'بطاقات',
    descriptionAr: 'شبكة بطاقات متجاوبة كما هي الآن (من 2 إلى 8 مقالات).',
    autoItems: null,
  },
  featureListCards: {
    key: 'featureListCards',
    labelAr: 'خبر رئيسي وقائمة',
    descriptionAr: 'خبر رئيسي كبير، و3 أخبار جانبية، و4 بطاقات أسفل. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  mixedMedia: {
    key: 'mixedMedia',
    labelAr: 'منوّع مع فيديو',
    descriptionAr: 'بطاقتان كبيرتان، و4 أخبار جانبية، وبطاقتا فيديو. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  pressPanels: {
    key: 'pressPanels',
    labelAr: 'صحافة وقسمان جانبيان',
    descriptionAr:
      'شبكة 3×2 للصحافة، ثم قسمان جانبيان ببطاقتين لكل قسم. يعرض 6 مقالات تلقائيًا + تصنيفين جانبيين اختياريين.',
    autoItems: 6,
  },
  videoMosaic: {
    key: 'videoMosaic',
    labelAr: 'شبكة فيديو',
    descriptionAr:
      'بطاقة فيديو كبيرة و4 بطاقات صغيرة، مع شرائح للتصنيفات الفرعية. يعرض 5 مقالات تلقائيًا.',
    autoItems: 5,
  },
  documentary: {
    key: 'documentary',
    labelAr: 'وثائقيات',
    descriptionAr: 'فيديو رئيسي كبير و3 عناصر جانبية بها صور ومقتطفات. يعرض 4 مقالات تلقائيًا.',
    autoItems: 4,
  },
  podcastCarousel: {
    key: 'podcastCarousel',
    labelAr: 'بودكاست',
    descriptionAr:
      'شريط بودكاست دائري ثلاثي الأبعاد ببطاقة مركزية مضيئة وبطاقات جانبية مائلة باهتة وأسهم مربعة للتنقّل. يعرض 5 مقالات تلقائيًا من التصنيف وتصنيفاته الفرعية؛ لظهور ثلاث بطاقات يلزم 3 مقالات منشورة على الأقل.',
    autoItems: 5,
  },
  storyCards: {
    key: 'storyCards',
    labelAr: 'قصة و4 بطاقات',
    descriptionAr: 'صورة كبيرة بجانبها العنوان والمقتطف، وتحتها 4 بطاقات. يعرض 5 مقالات تلقائيًا.',
    autoItems: 5,
  },
  storySlider: {
    key: 'storySlider',
    labelAr: 'قصة وشريط',
    descriptionAr: 'صورة كبيرة بجانبها العنوان والمقتطف، وتحتها شريط بطاقات يتحرك بالأسهم. يعرض 9 مقالات تلقائيًا.',
    autoItems: 9,
  },
  cardSlider: {
    key: 'cardSlider',
    labelAr: 'شريط بطاقات',
    descriptionAr: 'صف واحد من البطاقات يتحرك بالأسهم أو باللمس. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  specialFile: {
    key: 'specialFile',
    labelAr: 'ملف خاص',
    descriptionAr: 'العنوان على لافتة عريضة بلون الموقع، ثم قصة كبيرة و4 بطاقات. يعرض 5 مقالات تلقائيًا.',
    autoItems: 5,
  },
  opinion: {
    key: 'opinion',
    labelAr: 'مقالات رأي',
    descriptionAr: 'مقال كبير مع كاتبه، ثم 3 مقالات بصور كتّابها. يعرض 4 مقالات تلقائيًا.',
    autoItems: 4,
  },
  storyRows: {
    key: 'storyRows',
    labelAr: 'قصة على خلفية هادئة',
    descriptionAr: 'قصة كبيرة و3 أخبار صغيرة على خلفية ملوّنة بهدوء. مناسب للرياضة. يعرض 4 مقالات تلقائيًا.',
    autoItems: 4,
  },
  longReads: {
    key: 'longReads',
    labelAr: 'قراءات طويلة',
    descriptionAr: 'خلفية داكنة، وقصة كبيرة، و4 صور طويلة. يعرض 5 مقالات تلقائيًا.',
    autoItems: 5,
  },
  videoStage: {
    key: 'videoStage',
    labelAr: 'فيديو على خلفية داكنة',
    descriptionAr: 'خلفية داكنة، وفيديو كبير، وشريط بطاقات يتحرك بالأسهم. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  numberedList: {
    key: 'numberedList',
    labelAr: 'قائمة مرقّمة',
    descriptionAr: '8 أخبار مرقّمة في عمودين. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  newsGrid: {
    key: 'newsGrid',
    labelAr: 'ثلاثة أعمدة',
    descriptionAr: '9 أخبار في ثلاثة أعمدة بينها خطوط رفيعة. يعرض 9 مقالات تلقائيًا.',
    autoItems: 9,
  },
}

export const HOMEPAGE_SECTION_LAYOUT_OPTIONS = HOMEPAGE_SECTION_LAYOUT_KEYS.map((value) => ({
  value,
  label: HOMEPAGE_SECTION_LAYOUTS[value].labelAr,
}))

export function isHomepageSectionLayoutKey(
  value: unknown,
): value is HomepageSectionLayoutKey {
  return (
    typeof value === 'string' &&
    (HOMEPAGE_SECTION_LAYOUT_KEYS as readonly string[]).includes(value)
  )
}

export function normalizeHomepageSectionLayout(value: unknown): HomepageSectionLayoutKey {
  return isHomepageSectionLayoutKey(value) ? value : 'cards'
}

/**
 * New designs own their article count; `cards` keeps the admin-configured
 * limit (2–8). The hidden limit value on new-design rows is ignored.
 */
export function homepageSectionArticleCount(
  layout: HomepageSectionLayoutKey,
  configuredLimit: unknown,
): number {
  const auto = HOMEPAGE_SECTION_LAYOUTS[layout].autoItems
  if (auto !== null) return auto

  const fallback = 4
  const raw = Number(configuredLimit)
  const requested = Number.isFinite(raw) ? Math.trunc(raw) : fallback
  return Math.min(8, Math.max(2, requested))
}
