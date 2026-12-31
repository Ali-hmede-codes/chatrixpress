import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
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

export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: 'الصفحة الرئيسية',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'المحتوى',
    description:
      'اختر تصميم أعلى الصفحة وأقسام التصنيفات. تُضاف التصنيفات الرئيسية تلقائيًا ويمكنك تعديل تصميمها وترتيبها أو حذفها.',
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
      name: 'showBreaking',
      type: 'checkbox',
      label: 'تفعيل الأخبار العاجلة ووسم «عاجل» في الشريطين',
      defaultValue: true,
      admin: {
        description:
          'يُظهر الأخبار العاجلة ووسم «عاجل» في شريطي آخر الأخبار وعلى مدار الساعة حسب مصدر كل شريط.',
      },
    },
    {
      name: 'showStories',
      type: 'checkbox',
      label: 'إظهار القصص أعلى الصفحة',
      defaultValue: true,
      admin: {
        description: 'دوائر القصص. تختفي وحدها إن لم توجد قصة حالية، وتبقى صفحة القصص متاحة.',
      },
    },
    {
      type: 'collapsible',
      label: 'شريط «آخر الأخبار» العلوي',
      fields: [
        {
          name: 'topBarEnabled',
          type: 'checkbox',
          label: 'إظهار الشريط في الصفحة الرئيسية',
          defaultValue: true,
          admin: {
            description: 'أوقفه لإخفاء الشريط المتحرك أعلى الصفحة. لا يؤثر على شريط «على مدار الساعة».',
          },
        },
        {
          name: 'topBarSource',
          type: 'select',
          label: 'مصدر الأخبار',
          required: true,
          defaultValue: 'both',
          options: HOMEPAGE_TICKER_SOURCE_OPTIONS,
          admin: {
            condition: (data) => data?.topBarEnabled !== false,
            description:
              'اختر ما يظهر في الشريط: الأخبار العاجلة من تبويب الأخبار العاجلة، أو آخر المقالات المنشورة، أو الاثنين معًا.',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'شريط «على مدار الساعة»',
      fields: tickerSettingsFields,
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
      label: 'رائج الآن',
      admin: {
        initCollapsed: true,
        description: 'اختر بين التعبئة التلقائية والاختيار اليدوي، وثبّت المقالات التي تريدها أولًا.',
      },
      fields: homepageTrendingFields,
    },
    {
      name: 'autoAddSections',
      type: 'checkbox',
      label: 'إضافة أقسام التصنيفات تلقائيًا',
      defaultValue: true,
      admin: {
        description:
          'عند التفعيل تُضاف التصنيفات الرئيسية تلقائيًا (حتى 8) بترتيبها في الترويسة. احذف أي صف لاستبعاد قسمه، ويمكنك إعادته من القائمة أدناه.',
      },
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
          'حتى 8 أقسام. الترتيب هنا هو ترتيب الظهور. التصنيفات الرئيسية تُضاف تلقائيًا، ويمكنك تغيير تصميم أي قسم أو ترتيبه أو حذفه.',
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
            description: 'إظهار أزرار التصنيفات الفرعية تحت عنوان القسم. الضغط على أحدها يعرض مقالاته في مكانه دون مغادرة الصفحة الرئيسية.',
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
    {
      name: 'excludedSectionCategories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: 'تصنيفات مستبعدة من الصفحة الرئيسية',
      admin: {
        condition: (data) => data?.autoAddSections !== false,
        description:
          'تتحدث تلقائيًا عند حذف صف قسم. احذف تصنيفًا من هنا لإعادته إلى الصفحة الرئيسية، أو أضفه هنا لإخفائه منها.',
      },
    },
  ],
}
