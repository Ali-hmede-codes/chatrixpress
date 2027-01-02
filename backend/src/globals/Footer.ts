import type { GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  purgeEverythingAfterSave,
  validateHttpsUrl,
  validateNavUrl,
} from '../hooks/globals'

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'أسفل الموقع',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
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
      type: 'tabs',
      tabs: [
        {
          label: 'حسابات التواصل',
          fields: [
            {
              name: 'socialLinks',
              type: 'array',
              label: 'حساباتك على مواقع التواصل',
              labels: {
                singular: 'رابط تواصل',
                plural: 'روابط تواصل',
              },
              maxRows: 8,
              admin: {
                initCollapsed: true,
                description: 'تظهر أيقوناتها أعلى الموقع وأسفله.',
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
          ],
        },
        {
          label: 'الروابط والحقوق',
          fields: [
            {
              name: 'showCategories',
              type: 'checkbox',
              label: 'إظهار التصنيفات',
              defaultValue: true,
              admin: {
                description: 'كل التصنيفات الرئيسية.',
              },
            },
            {
              name: 'showPages',
              type: 'checkbox',
              label: 'إظهار الصفحات',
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
              label: 'صفحات لا تظهر هنا',
              admin: {
                condition: (data) => data?.showPages !== false,
                description: 'تبقى الصفحة منشورة ويختفي رابطها من أسفل الموقع فقط.',
              },
            },
            {
              name: 'columns',
              type: 'array',
              label: 'أعمدة روابط إضافية',
              labels: {
                singular: 'عمود',
                plural: 'أعمدة',
              },
              maxRows: 4,
              admin: {
                initCollapsed: true,
                description:
                  'اختيارية، حتى 4 أعمدة وفي كل عمود 8 روابط.',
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
        },
      ],
    },
  ],
}
