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
      'عناوين عاجلة قصيرة تظهر في الشريط العلوي وقسم «على مدار الساعة»، وتختفي تلقائيًا بعد 24 ساعة.',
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
      name: 'items',
      type: 'array',
      label: 'عناوين الأخبار العاجلة',
      labels: {
        singular: 'خبر عاجل',
        plural: 'أخبار عاجلة',
      },
      admin: {
        initCollapsed: true,
        description:
          'ترتيب الصفوف هو ترتيب الظهور. الرابط اختياري، ويُضاف وقت الإضافة تلقائيًا.',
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
