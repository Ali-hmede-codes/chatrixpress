/**
 * Feature-flag keys, defaults, and dependency rules (docs/19-modular-features-and-removal.md).
 * Pure module: safe to import from client or server code. Flags are product
 * switches, never authorization.
 */

export const FEATURE_FLAG_KEYS = [
  'search',
  'contactForm',
  'tags',
  'tagPages',
  'breaking',
  'trending',
  'trendingPage',
  'relatedArticles',
  'shareButtons',
  'readingTime',
  'stories',
] as const

export type FeatureFlagKey = (typeof FEATURE_FLAG_KEYS)[number]
export type FeatureFlags = Record<FeatureFlagKey, boolean>

export const DEFAULT_FEATURE_FLAGS: Readonly<FeatureFlags> = Object.freeze(
  Object.fromEntries(FEATURE_FLAG_KEYS.map((key) => [key, true])) as FeatureFlags,
)

export type FeatureFlagLabels = Record<FeatureFlagKey, { label: string; description: string }>

export const FEATURE_FLAG_LABELS: FeatureFlagLabels = {
  search: {
    label: 'البحث في الموقع',
    description: 'صفحة البحث /search وزر البحث في الترويسة.',
  },
  contactForm: {
    label: 'نموذج التواصل',
    description: 'كتلة النموذج في الصفحات واستقبال الرسائل من الزوار.',
  },
  tags: {
    label: 'الوسوم والكلمات المفتاحية',
    description: 'وسوم # على المقالات والوسوم في البحث.',
  },
  tagPages: {
    label: 'صفحات الوسوم',
    description: 'صفحات /tag/{slug} المفهرسة للوسوم التي تستوفي الشروط. تتطلب تفعيل الوسوم.',
  },
  breaking: {
    label: 'الأخبار العاجلة',
    description: 'وسم «عاجل» وإبراز الخبر العاجل الأحدث في شريط «على مدار الساعة» بالرئيسية.',
  },
  trending: {
    label: 'رائج الآن',
    description: 'قسم «رائج الآن» في الرئيسية، تلقائي أو يدوي من إعدادات الصفحة الرئيسية، بلا عدّاد مشاهدات.',
  },
  trendingPage: {
    label: 'صفحة رائج الآن',
    description: 'صفحة /trending. تتطلب تفعيل ميزة الرائج.',
  },
  relatedArticles: {
    label: 'المقالات ذات الصلة',
    description: 'قسم المقالات ذات الصلة أسفل المقال.',
  },
  shareButtons: {
    label: 'أزرار المشاركة',
    description: 'روابط مشاركة مباشرة وزر نسخ الرابط في صفحة المقال.',
  },
  readingTime: {
    label: 'زمن القراءة',
    description: 'سطر «قراءة في N دقائق» في صفحة المقال (يُحسب عند العرض).',
  },
  stories: {
    label: 'القصص',
    description: 'دوائر القصص في الصفحة الرئيسية وصفحة /stories.',
  },
}

export function isFeatureFlagKey(value: unknown): value is FeatureFlagKey {
  return typeof value === 'string' && (FEATURE_FLAG_KEYS as readonly string[]).includes(value)
}

/** Coerce stored global data to complete flags; missing/invalid values default to true. */
export function resolveFeatureFlags(raw: unknown): FeatureFlags {
  const out: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS }
  if (!raw || typeof raw !== 'object') return out
  const record = raw as Record<string, unknown>
  for (const key of FEATURE_FLAG_KEYS) {
    const value = record[key]
    if (typeof value === 'boolean') out[key] = value
  }
  return out
}

export type FlagDependencyError = {
  code: 'TAG_PAGES_REQUIRE_TAGS' | 'TRENDING_PAGE_REQUIRES_TRENDING'
  message: string
}

/** Validate the effective flag combination before saving. */
export function validateFeatureFlagDependencies(flagsInput: unknown): FlagDependencyError | null {
  const flags = resolveFeatureFlags(flagsInput)
  if (flags.tagPages && !flags.tags) {
    return {
      code: 'TAG_PAGES_REQUIRE_TAGS',
      message:
        'تعارض في المزايا: صفحات الوسوم تتطلب تفعيل الوسوم. فعّل «الوسوم والكلمات المفتاحية» أولاً، أو عطّل «صفحات الوسوم».',
    }
  }
  if (flags.trendingPage && !flags.trending) {
    return {
      code: 'TRENDING_PAGE_REQUIRES_TRENDING',
      message:
        'تعارض في المزايا: صفحة «رائج الآن» تتطلب تفعيل ميزة الرائج. فعّل «رائج الآن» أولاً، أو عطّل «صفحة رائج الآن».',
    }
  }
  return null
}

export function isFlagEnabled(flags: FeatureFlags, key: FeatureFlagKey): boolean {
  return flags[key] === true
}
