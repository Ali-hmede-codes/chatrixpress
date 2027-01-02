import type { Field } from 'payload'

import { adminFieldOnly, adminOnlyCondition } from '../../access'
import { choiceButtons } from '../../components/admin/field-components'
import { normalizeTrendingMode, TRENDING_HOME_LIMIT, TRENDING_MODE_OPTIONS } from './lib/trending'

/**
 * Homepage global additions owned by the trending module (docs/22 2.3).
 * Persisted even when the `trending` flag is off so no data is lost.
 */
export const homepageTrendingFields: Field[] = [
  {
    name: 'showTrending',
    type: 'checkbox',
    label: 'إظهار قسم «رائج الآن»',
    defaultValue: true,
    admin: {
      description: 'يظهر القسم عند تفعيل ميزة «رائج الآن» وتوفر مقالات.',
    },
  },
  {
    name: 'trendingMode',
    type: 'select',
    label: 'من يختار الأخبار؟',
    required: true,
    defaultValue: TRENDING_MODE_OPTIONS[0].value,
    options: [...TRENDING_MODE_OPTIONS],
    admin: {
      components: { Field: choiceButtons },
      description:
        'الاختيار التلقائي يفضّل الأحدث والعاجل والمميز. يسري أيضًا على صفحة «رائج الآن».',
    },
  },
  {
    name: 'trendingStories',
    type: 'relationship',
    relationTo: 'articles',
    hasMany: true,
    label: 'اختياراتك',
    validate: (value: unknown) =>
      !Array.isArray(value) || value.length <= TRENDING_HOME_LIMIT
        ? true
        : 'يمكن تثبيت 5 مقالات كحد أقصى في «رائج الآن».',
    admin: {
      condition: (data) => normalizeTrendingMode(data?.trendingMode) !== 'auto',
      description:
        'حتى 5 مقالات تظهر أولًا وبهذا الترتيب. ويمكنك أيضًا تفعيل «رائج الآن» من صفحة أي مقال.',
    },
  },
]

/**
 * Editorial trending fields (docs/22 section 2.1). Stored in the schema even
 * when the `trending` flag is off; admin-only updates (authors never set them).
 */
export const trendingFields: Field[] = [
  {
    name: 'trending',
    type: 'checkbox',
    label: 'أضِفه إلى «رائج الآن»',
    defaultValue: false,
    index: true,
    access: {
      create: adminFieldOnly,
      update: adminFieldOnly,
    },
    hooks: {
      beforeDuplicate: [() => false],
    },
    admin: {
      condition: adminOnlyCondition,
      description:
        'لا أثر له إذا كان الاختيار «تلقائي فقط» في إعدادات الصفحة الرئيسية.',
    },
  },
  {
    name: 'trendingUntil',
    type: 'date',
    label: 'يخرج من «رائج الآن» في',
    index: true,
    access: {
      create: adminFieldOnly,
      update: adminFieldOnly,
    },
    hooks: {
      beforeDuplicate: [() => null],
    },
    admin: {
      condition: (data, siblingData, context) =>
        Boolean(data?.trending || data?.trendingUntil) &&
        adminOnlyCondition(data, siblingData, context),
      date: {
        pickerAppearance: 'dayAndTime',
      },
      description:
        'اختياري. إذا تركته فارغًا يخرج المقال بعد 48 ساعة من نشره.',
    },
  },
]
