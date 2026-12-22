import type { Field } from 'payload'

import { adminFieldOnly, adminOnlyCondition } from '../../access'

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
    name: 'trendingStories',
    type: 'relationship',
    relationTo: 'articles',
    hasMany: true,
    label: 'تثبيت يدوي لـ«رائج الآن»',
    validate: (value: unknown) =>
      !Array.isArray(value) || value.length <= 5
        ? true
        : 'يمكن تثبيت 5 مقالات كحد أقصى في «رائج الآن».',
    admin: {
      description: 'حتى 5 مقالات تظهر أولًا. اتركه فارغًا ليمتلئ القسم تلقائيًا.',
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
    label: 'رائج الآن (اختيار تحريري)',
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
        'اختيار تحريري لعرض المقال في «رائج الآن»؛ لا يعتمد على المشاهدات.',
    },
  },
  {
    name: 'trendingUntil',
    type: 'date',
    label: 'ينتهي الرائج في',
    index: true,
    access: {
      create: adminFieldOnly,
      update: adminFieldOnly,
    },
    hooks: {
      beforeDuplicate: [() => null],
    },
    admin: {
      condition: adminOnlyCondition,
      date: {
        pickerAppearance: 'dayAndTime',
      },
      description:
        'اختياري: ينتهي الرائج تلقائيًا بعد 48 ساعة من النشر إن تُرك فارغًا.',
    },
  },
]
