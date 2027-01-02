import type { GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { choiceButtons } from '../components/admin/field-components'
import { purgeEverythingAfterSave, validateNavUrl } from '../hooks/globals'
import { HEADER_LOGO_ASPECT_OPTIONS } from '../lib/header-logo'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'أعلى الموقع',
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
    afterChange: [purgeEverythingAfterSave('header')],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'الشعار',
          fields: [
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              label: 'الشعار',
              admin: {
                description:
                  'اختياري. بدونه يظهر اسم الموقع.',
              },
            },
            {
              name: 'showSiteName',
              type: 'checkbox',
              label: 'إظهار اسم الموقع بجانب الشعار',
              defaultValue: true,
              admin: {
                description:
                  'أوقفه لعرض الشعار وحده.',
              },
            },
            {
              name: 'logoAspectRatio',
              type: 'select',
              label: 'شكل الإطار حول الشعار',
              defaultValue: 'original',
              options: HEADER_LOGO_ASPECT_OPTIONS,
              admin: {
                components: { Field: choiceButtons },
                description:
                  'يظهر الشعار كاملًا دون قص في كل الأشكال.',
              },
            },
          ],
        },
        {
          label: 'القائمة',
          fields: [
            {
              name: 'showCategories',
              type: 'checkbox',
              label: 'إظهار التصنيفات في القائمة',
              defaultValue: true,
              admin: {
                description:
                  'أول 8 تصنيفات، والباقي داخل «المزيد». رتّبها من صفحة كل تصنيف.',
              },
            },
            {
              name: 'categoriesPosition',
              type: 'select',
              label: 'مكان التصنيفات',
              defaultValue: 'after',
              options: [
                { label: 'بعد روابطك', value: 'after' },
                { label: 'قبل روابطك', value: 'before' },
                { label: 'التصنيفات فقط', value: 'only' },
              ],
              admin: {
                condition: (data) => data?.showCategories !== false,
                components: { Field: choiceButtons },
                description:
                  '«التصنيفات فقط» تخفي الروابط التي تضيفها أنت.',
              },
            },
            {
              name: 'navItems',
              type: 'array',
              label: 'روابط تضيفها أنت',
              labels: {
                singular: 'رابط',
                plural: 'روابط',
              },
              maxRows: 8,
              admin: {
                initCollapsed: true,
                description:
                  'اختيارية، حتى 8. اكتب مسارًا مثل /about أو رابط https كاملًا.',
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
                  maxLength: 40,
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
            {
              name: 'showSearch',
              type: 'checkbox',
              label: 'إظهار زر البحث',
              defaultValue: true,
              admin: {
                description: 'يظهر فقط عندما تكون ميزة البحث مفعّلة.',
              },
            },
          ],
        },
      ],
    },
  ],
}
