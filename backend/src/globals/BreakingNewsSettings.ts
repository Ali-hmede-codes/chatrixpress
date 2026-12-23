import type { GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { quickNewsFields } from '../features/quick-news/fields'
import {
  filterExpiredQuickNewsAfterRead,
  purgeQuickNewsHomepage,
  stampAndPruneQuickNews,
} from '../features/quick-news/hooks'

export const BreakingNewsSettings: GlobalConfig = {
  slug: 'breaking-news',
  label: 'الأخبار العاجلة',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'المحتوى',
    description:
      'أضف الأخبار العاجلة وعدّلها أو احذفها من الصندوق أعلاه. تظهر في الشريطين حسب إعدادات الصفحة الرئيسية، وتُحذف تلقائيًا بعد 24 ساعة.',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    beforeChange: [stampAndPruneQuickNews],
    afterRead: [filterExpiredQuickNewsAfterRead],
    afterChange: [purgeQuickNewsHomepage],
  },
  fields: [
    {
      type: 'ui',
      name: 'quickAdd',
      admin: {
        components: {
          Field: {
            path: '@/components/admin/BreakingNewsQuickAdd',
            exportName: 'BreakingNewsQuickAdd',
          },
        },
      },
    },
    {
      name: 'items',
      type: 'array',
      label: 'عناوين الأخبار العاجلة',
      labels: {
        singular: 'خبر عاجل',
        plural: 'أخبار عاجلة',
      },
      admin: {
        hidden: true,
        initCollapsed: true,
        description:
          'يظهر الأحدث إضافة في الأعلى تلقائيًا، ويختفي كل خبر بعد 24 ساعة. الرابط اختياري.',
        components: {
          RowLabel: {
            path: '@/components/admin/AdminRowLabels',
            exportName: 'BreakingNewsRowLabel',
          },
        },
      },
      fields: quickNewsFields,
    },
  ],
}
