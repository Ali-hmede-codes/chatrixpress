import type { GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  purgeEverythingAfterSave,
  validateHttpsUrl,
  validateNavUrl,
} from '../hooks/globals'

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'التذييل',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'التصنيفات والصفحات تظهر في التذييل تلقائيًا. أضف هنا حساباتك على مواقع التواصل وأي روابط أخرى.',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    afterChange: [purgeEverythingAfterSave('footer')],
  },
  fields: [
    {
      name: 'showCategories',
      type: 'checkbox',
      label: 'إظهار التصنيفات تلقائيًا',
      defaultValue: true,
      admin: {
        description: 'كل التصنيفات الرئيسية بنفس ترتيبها في الترويسة.',
      },
    },
    {
      name: 'showPages',
      type: 'checkbox',
      label: 'إظهار الصفحات تلقائيًا',
      defaultValue: true,
      admin: {
        description: 'كل الصفحات المنشورة، مع صفحتي «رائج الآن» و«كتّاب المنصة».',
      },
    },
    {
      name: 'hiddenPages',
      type: 'relationship',
      relationTo: 'pages',
      hasMany: true,
      label: 'صفحات لا تظهر في التذييل',
      admin: {
        condition: (data) => data?.showPages !== false,
        description: 'اختياري. الصفحة تبقى منشورة ويختفي رابطها من التذييل فقط.',
      },
    },
    {
      name: 'socialLinks',
      type: 'array',
      label: 'روابط التواصل الاجتماعي',
      labels: {
        singular: 'رابط تواصل',
        plural: 'روابط تواصل',
      },
      maxRows: 8,
      admin: {
        initCollapsed: true,
        description: 'تظهر أيقوناتها في التذييل وفي الشريط العلوي للموقع.',
        components: {
          RowLabel: {
            path: '@/components/admin/AdminRowLabels',
            exportName: 'FooterSocialRowLabel',
          },
        },
      },
      fields: [
        {
          name: 'platform',
          type: 'select',
          label: 'المنصة',
          required: true,
          options: [
            { label: 'فيسبوك', value: 'facebook' },
            { label: 'X (تويتر)', value: 'x' },
            { label: 'تيليجرام', value: 'telegram' },
            { label: 'يوتيوب', value: 'youtube' },
            { label: 'إنستغرام', value: 'instagram' },
            { label: 'واتساب', value: 'whatsapp' },
            { label: 'لينكدإن', value: 'linkedin' },
            { label: 'تيك توك', value: 'tiktok' },
          ],
        },
        {
          name: 'url',
          type: 'text',
          label: 'الرابط',
          required: true,
          maxLength: 300,
          validate: validateHttpsUrl,
          admin: {
            description: 'يجب أن يكون رابطًا https:// صالحًا.',
          },
        },
      ],
    },
    {
      name: 'columns',
      type: 'array',
      label: 'أعمدة إضافية',
      labels: {
        singular: 'عمود',
        plural: 'أعمدة',
      },
      maxRows: 4,
      admin: {
        initCollapsed: true,
        description:
          'اختيارية، حتى 4 أعمدة وفي كل عمود 8 روابط. الرابط المكرر مع تصنيف أو صفحة تظهر تلقائيًا يُخفى.',
        components: {
          RowLabel: {
            path: '@/components/admin/AdminRowLabels',
            exportName: 'FooterColumnRowLabel',
          },
        },
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          label: 'عنوان العمود',
          required: true,
          maxLength: 60,
        },
        {
          name: 'links',
          type: 'array',
          label: 'الروابط',
          labels: {
            singular: 'رابط',
            plural: 'روابط',
          },
          maxRows: 8,
          admin: {
            components: {
              RowLabel: {
                path: '@/components/admin/AdminRowLabels',
                exportName: 'LinkRowLabel',
              },
            },
          },
          fields: [
            {
              name: 'label',
              type: 'text',
              label: 'النص الظاهر',
              required: true,
              maxLength: 60,
            },
            {
              name: 'url',
              type: 'text',
              label: 'الرابط',
              required: true,
              maxLength: 300,
              validate: validateNavUrl,
            },
            {
              name: 'newTab',
              type: 'checkbox',
              label: 'فتح في تبويب جديد',
              defaultValue: false,
            },
          ],
        },
      ],
    },
    {
      name: 'copyright',
      type: 'text',
      label: 'سطر حقوق النشر',
      maxLength: 200,
    },
  ],
}
