import type { GlobalConfig } from 'payload'

import { anyone, staffOnly } from '../access'
import { quickNewsFields } from '../features/quick-news/fields'
import {
  filterExpiredQuickNewsAfterRead,
  purgeQuickNewsHomepage,
  stampAndPruneQuickNews,
} from '../features/quick-news/hooks'
import { announceBreakingNews } from '../features/webhooks/hooks'

export const BreakingNewsSettings: GlobalConfig = {
  slug: 'breaking-news',
  label: 'الأخبار العاجلة',
  admin: {
    hideAPIURL: true,
    group: 'المحتوى',
    description:
      'أضف خبرًا عاجلًا أو عاديًا، مع صورة أو فيديو إن أردت. تظهر الأخبار في الشريطين حسب إعدادات الصفحة الرئيسية، وتُحذف تلقائيًا بعد 24 ساعة.',
  },
  access: {
    read: anyone,
    update: staffOnly,
  },
  hooks: {
    beforeChange: [stampAndPruneQuickNews],
    afterRead: [filterExpiredQuickNewsAfterRead],
    afterChange: [purgeQuickNewsHomepage, announceBreakingNews],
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
