import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { purgeUrls } from '../lib/cloudflare'
import { homepageTrendingFields } from '../features/trending/fields'
import { HOMEPAGE_TOP_LAYOUT_OPTIONS } from '../features/homepage-top/layouts'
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

export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: 'الصفحة الرئيسية',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'المحتوى',
    description:
      'اختر تصميم أعلى الصفحة وأقسام التصنيفات. الخبر الرئيسي والأخبار الجانبية تلقائيان من أحدث المقالات.',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    afterChange: [purgeHomepageAfterChange],
  },
  fields: [
    {
      name: 'showBreaking',
      type: 'checkbox',
      label: 'إبراز «عاجل» في شريط على مدار الساعة',
      defaultValue: true,
      admin: {
        description: 'يُظهر وسم «عاجل» ويبرز أحدث خبر عاجل في الشريط.',
      },
    },
    {
      name: 'topLayout',
      type: 'select',
      label: 'تصميم أعلى الصفحة',
      required: true,
      defaultValue: 'leadListCards',
      options: HOMEPAGE_TOP_LAYOUT_OPTIONS,
      admin: {
        description: 'اختر شكل أعلى الصفحة. الخبر الرئيسي والأخبار الجانبية تلقائية دائمًا.',
      },
    },
    {
      type: 'collapsible',
      label: 'الرائج الآن',
      admin: {
        initCollapsed: true,
        description: 'اختيار يدوي اختياري لعناصر قسم «رائج الآن» في الصفحة الرئيسية.',
      },
      fields: homepageTrendingFields,
    },
    {
      name: 'sections',
      type: 'array',
      label: 'أقسام التصنيفات',
      labels: {
        singular: 'قسم',
        plural: 'أقسام',
      },
      admin: {
        initCollapsed: true,
        description:
          'أضف حتى 8 أقسام. الترتيب هنا هو ترتيب الظهور. التصنيف الفرعي يعرض مقالاته وتصنيفاته الفرعية فقط، والتصميم يحدد شكل القسم.',
        components: {
          RowLabel: {
            path: '@/components/admin/AdminRowLabels',
            exportName: 'HomepageSectionRowLabel',
          },
        },
      },
      fields: [
        {
          name: 'category',
          type: 'relationship',
          relationTo: 'categories',
          required: true,
          label: 'التصنيف',
          admin: {
            description: 'اختر تصنيف القسم. يمكن اختيار تصنيف رئيسي أو فرعي.',
          },
        },
        {
          name: 'layout',
          type: 'select',
          label: 'تصميم القسم',
          required: true,
          defaultValue: 'cards',
          options: HOMEPAGE_SECTION_LAYOUT_OPTIONS,
          admin: {
            description: 'اختر شكل القسم. عدد المقالات يتحدد تلقائيًا حسب التصميم.',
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
            condition: (_data, siblingData) =>
              normalizeHomepageSectionLayout(
                (siblingData as { layout?: unknown } | undefined)?.layout,
              ) === 'cards',
            description: 'عدد المقالات في تصميم البطاقات (من 2 إلى 8).',
          },
        },
        {
          name: 'showSubcategories',
          type: 'checkbox',
          label: 'إظهار التصنيفات الفرعية',
          defaultValue: true,
          admin: {
            description: 'إظهار شرائح التصنيفات الفرعية تحت عنوان القسم.',
          },
        },
        {
          name: 'sideCategoryOne',
          type: 'relationship',
          relationTo: 'categories',
          label: 'القسم الجانبي الأول (يمين)',
          admin: {
            condition: (_data, siblingData) =>
              normalizeHomepageSectionLayout(
                (siblingData as { layout?: unknown } | undefined)?.layout,
              ) === 'pressPanels',
            description: 'اختياري للتصميم 3. اتركه فارغًا للاختيار التلقائي.',
          },
        },
        {
          name: 'sideCategoryTwo',
          type: 'relationship',
          relationTo: 'categories',
          label: 'القسم الجانبي الثاني (يسار)',
          admin: {
            condition: (_data, siblingData) =>
              normalizeHomepageSectionLayout(
                (siblingData as { layout?: unknown } | undefined)?.layout,
              ) === 'pressPanels',
            description: 'اختياري للتصميم 3. اتركه فارغًا للاختيار التلقائي.',
          },
        },
      ],
    },
  ],
}
