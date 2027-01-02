import type { Field, GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { choiceButtons, pictureChoices } from '../components/admin/field-components'
import { purgeUrls } from '../lib/cloudflare'
import { homepageTrendingFields } from '../features/trending/fields'
import { HOMEPAGE_TOP_LAYOUT_OPTIONS } from '../features/homepage-top/layouts'
import { tickerSettingsFields } from '../features/quick-news/ticker-fields'
import { HOMEPAGE_TICKER_SOURCE_OPTIONS } from '../features/quick-news/sources'
import {
  fillHomepageSectionsOnRead,
  updateHomepageSectionsOnSave,
} from '../features/homepage-sections/auto'
import {
  HOMEPAGE_SECTION_LAYOUT_OPTIONS,
  normalizeHomepageSectionLayout,
} from '../features/homepage-sections/layouts'

export const purgeHomepageAfterChange: GlobalAfterChangeHook = async ({
  doc,
  previousDoc,
}) => {
  try {
    const targets = new Set<string>(['/', '/sitemap.xml', '/news-sitemap.xml'])
    const trendingChanged =
      JSON.stringify((doc as Record<string, unknown> | undefined)?.trendingMode) !==
        JSON.stringify((previousDoc as Record<string, unknown> | undefined)?.trendingMode) ||
      JSON.stringify((doc as Record<string, unknown> | undefined)?.showTrending) !==
        JSON.stringify((previousDoc as Record<string, unknown> | undefined)?.showTrending) ||
      JSON.stringify((doc as Record<string, unknown> | undefined)?.trendingStories) !==
        JSON.stringify((previousDoc as Record<string, unknown> | undefined)?.trendingStories)
    // Always include /trending when pinned/order settings change; harmless otherwise.
    if (trendingChanged || (doc as Record<string, unknown> | undefined)?.showTrending !== false) {
      targets.add('/trending')
    }
    await purgeUrls(targets)
  } catch (error) {
    console.error('[homepage] purge failed after save.', error)
  }
  return doc
}

const layoutIs =
  (layout: string) =>
  (_data: unknown, siblingData: unknown): boolean =>
    normalizeHomepageSectionLayout((siblingData as { layout?: unknown } | undefined)?.layout) ===
    layout

const topFields: Field[] = [
  {
    name: 'topLayout',
    type: 'select',
    label: 'شكل أعلى الصفحة',
    required: true,
    defaultValue: 'threeColumns',
    options: HOMEPAGE_TOP_LAYOUT_OPTIONS,
    admin: {
      components: { Field: pictureChoices('topLayout') },
      description: 'الأخبار تُختار تلقائيًا من الأحدث.',
    },
  },
  {
    name: 'showStories',
    type: 'checkbox',
    label: 'إظهار القصص',
    defaultValue: true,
    admin: {
      description: 'دوائر القصص أعلى الصفحة. تختفي وحدها إن لم توجد قصة حالية.',
    },
  },
]

const sectionFields: Field[] = [
  {
    name: 'category',
    type: 'relationship',
    relationTo: 'categories',
    required: true,
    label: 'التصنيف',
    admin: { allowCreate: false, allowEdit: false },
  },
  {
    name: 'title',
    type: 'text',
    label: 'عنوان القسم (اختياري)',
    maxLength: 60,
    admin: { description: 'اتركه فارغًا ليظهر اسم التصنيف.' },
  },
  {
    name: 'visible',
    type: 'checkbox',
    label: 'إظهار القسم للقرّاء',
    defaultValue: true,
    // The eye button in the row's title changes it.
    admin: { hidden: true },
  },
  {
    name: 'layout',
    type: 'select',
    label: 'شكل القسم',
    required: true,
    defaultValue: 'cards',
    options: HOMEPAGE_SECTION_LAYOUT_OPTIONS,
    admin: {
      components: { Field: pictureChoices('sectionLayout') },
    },
  },
  {
    name: 'opinionOnly',
    type: 'checkbox',
    label: 'مقالات الرأي فقط',
    defaultValue: false,
    admin: {
      condition: layoutIs('opinion'),
      description:
        'يعرض فقط المقالات التي نوعها «رأي». يختفي القسم إن لم يوجد منها شيء في التصنيف.',
    },
  },
  {
    name: 'limit',
    type: 'number',
    label: 'عدد المقالات',
    required: true,
    defaultValue: 4,
    min: 2,
    max: 8,
    admin: {
      condition: layoutIs('cards'),
      description: 'من 2 إلى 8.',
    },
  },
  {
    name: 'showSubcategories',
    type: 'checkbox',
    label: 'إظهار التصنيفات الفرعية',
    defaultValue: true,
    admin: {
      description: 'أزرار تحت عنوان القسم، تعرض مقالات كل تصنيف فرعي في مكانها.',
    },
  },
  {
    name: 'sideCategoryOne',
    type: 'relationship',
    relationTo: 'categories',
    label: 'القسم الجانبي الأول (اختياري)',
    admin: {
      condition: layoutIs('pressPanels'),
      allowCreate: false,
      allowEdit: false,
      description: 'اتركه فارغًا ليُختار تلقائيًا.',
    },
  },
  {
    name: 'sideCategoryTwo',
    type: 'relationship',
    relationTo: 'categories',
    label: 'القسم الجانبي الثاني (اختياري)',
    admin: {
      condition: layoutIs('pressPanels'),
      allowCreate: false,
      allowEdit: false,
      description: 'اتركه فارغًا ليُختار تلقائيًا.',
    },
  },
]

const categoryFields: Field[] = [
  {
    name: 'sections',
    type: 'array',
    label: 'الأقسام بترتيب ظهورها',
    labels: {
      singular: 'قسم',
      plural: 'أقسام',
    },
    admin: {
      initCollapsed: true,
      components: {
        Field: {
          path: '@/components/admin/HomepageSections',
          exportName: 'HomepageSectionsField',
        },
        RowLabel: {
          path: '@/components/admin/HomepageSections',
          exportName: 'HomepageSectionRowLabel',
        },
      },
    },
    fields: sectionFields,
  },
  {
    name: 'autoAddSections',
    type: 'checkbox',
    label: 'إضافة التصنيفات الجديدة تلقائيًا',
    defaultValue: true,
    admin: {
      description: 'كل تصنيف رئيسي جديد يصبح قسمًا هنا. القسم الذي تحذفه لا يعود وحده.',
    },
  },
  {
    // Kept by the server when a section is removed or added back.
    name: 'excludedSectionCategories',
    type: 'relationship',
    relationTo: 'categories',
    hasMany: true,
    label: 'تصنيفات محذوفة من الصفحة الرئيسية',
    admin: { hidden: true },
  },
]

const barFields: Field[] = [
  {
    name: 'showBreaking',
    type: 'checkbox',
    label: 'إظهار الأخبار العاجلة في الشريطين',
    defaultValue: true,
    admin: {
      description: 'مع وسم «عاجل».',
    },
  },
  {
    type: 'collapsible',
    label: 'الشريط المتحرك «آخر الأخبار»',
    fields: [
      {
        name: 'topBarEnabled',
        type: 'checkbox',
        label: 'إظهار الشريط',
        defaultValue: true,
      },
      {
        name: 'topBarSource',
        type: 'select',
        label: 'ماذا يعرض؟',
        required: true,
        defaultValue: 'both',
        options: HOMEPAGE_TICKER_SOURCE_OPTIONS,
        admin: {
          condition: (data) => data?.topBarEnabled !== false,
          components: { Field: choiceButtons },
        },
      },
    ],
  },
  {
    type: 'collapsible',
    label: 'قائمة «على مدار الساعة»',
    fields: tickerSettingsFields,
  },
]

/** The page from top to bottom, one tab per part (ADR-0041). */
export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: 'الصفحة الرئيسية',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'المحتوى',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    afterRead: [fillHomepageSectionsOnRead],
    beforeChange: [updateHomepageSectionsOnSave],
    afterChange: [purgeHomepageAfterChange],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        { label: 'الأقسام', fields: categoryFields },
        { label: 'أعلى الصفحة', fields: topFields },
        { label: 'شريط الأخبار', fields: barFields },
        { label: 'رائج الآن', fields: homepageTrendingFields },
      ],
    },
  ],
}
