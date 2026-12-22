/**
 * Homepage category-section designs (owner reference designs, 19 Dec 2026).
 * The existing `cards` grid stays the default; the six new keys map one-to-one
 * to the reference screenshots and can be selected per section in the homepage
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
    labelAr: 'بطاقات (الافتراضي)',
    descriptionAr: 'شبكة بطاقات متجاوبة كما هي الآن (من 2 إلى 8 مقالات).',
    autoItems: null,
  },
  featureListCards: {
    key: 'featureListCards',
    labelAr: 'تصميم 1: خبر رئيسي + قائمة + بطاقات',
    descriptionAr: 'خبر رئيسي كبير، و3 أخبار جانبية، و4 بطاقات أسفل. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  mixedMedia: {
    key: 'mixedMedia',
    labelAr: 'تصميم 2: واجهة مختلطة (بطاقات + قائمة + فيديو)',
    descriptionAr: 'بطاقتان كبيرتان، و4 أخبار جانبية، وبطاقتا فيديو. يعرض 8 مقالات تلقائيًا.',
    autoItems: 8,
  },
  pressPanels: {
    key: 'pressPanels',
    labelAr: 'تصميم 3: صحافة مترجمة + قسمان جانبيان',
    descriptionAr:
      'شبكة 3×2 للصحافة، ثم قسمان جانبيان ببطاقتين لكل قسم. يعرض 6 مقالات تلقائيًا + تصنيفين جانبيين اختياريين.',
    autoItems: 6,
  },
  videoMosaic: {
    key: 'videoMosaic',
    labelAr: 'تصميم 4: الفيديو (شبكة كبيرة/صغيرة)',
    descriptionAr:
      'بطاقة فيديو كبيرة و4 بطاقات صغيرة، مع شرائح للتصنيفات الفرعية. يعرض 5 مقالات تلقائيًا.',
    autoItems: 5,
  },
  documentary: {
    key: 'documentary',
    labelAr: 'تصميم 5: وثائقيات (فيديو كبير + قائمة)',
    descriptionAr: 'فيديو رئيسي كبير و3 عناصر جانبية بها صور ومقتطفات. يعرض 4 مقالات تلقائيًا.',
    autoItems: 4,
  },
  podcastCarousel: {
    key: 'podcastCarousel',
    labelAr: 'تصميم 6: بودكاست (شريط أفقي)',
    descriptionAr:
      'شريط بودكاست دائري ثلاثي الأبعاد ببطاقة مركزية مضيئة وبطاقات جانبية مائلة باهتة وأسهم مربعة للتنقّل. يعرض 5 مقالات تلقائيًا من التصنيف وتصنيفاته الفرعية؛ لظهور ثلاث بطاقات يلزم 3 مقالات منشورة على الأقل.',
    autoItems: 5,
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
