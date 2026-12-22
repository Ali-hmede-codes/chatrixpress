import type { Field, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  purgeEverythingAfterSave,
  validateHttpsUrl,
  validateNavUrl,
} from '../hooks/globals'

const FOOTER_EXTRA_FIELDS = new Set(['copyright', 'socialLinks'])

function withFooterExtras(fields: Field[]): Field[] {
  const primary = fields.filter(
    (field) => !('name' in field) || !FOOTER_EXTRA_FIELDS.has(String(field.name)),
  )
  const extra = fields.filter(
    (field) => 'name' in field && FOOTER_EXTRA_FIELDS.has(String(field.name)),
  )
  return [
    ...primary,
    {
      type: 'collapsible',
      label: 'معلومات إضافية',
      admin: {
        initCollapsed: true,
        description: 'سطر الحقوق وروابط التواصل الاجتماعي.',
      },
      fields: extra,
    },
  ]
}

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'التذييل',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'أعمدة روابط التذييل. سطر الحقوق وروابط التواصل الاجتماعي داخل «معلومات إضافية».',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    afterChange: [purgeEverythingAfterSave('footer')],
  },
  fields: withFooterExtras([
    {
      name: 'columns',
      type: 'array',
      label: 'أعمدة الروابط',
      labels: {
        singular: 'عمود',
        plural: 'أعمدة',
      },
      maxRows: 4,
      admin: {
        initCollapsed: true,
        description: 'حتى 4 أعمدة، وفي كل عمود حتى 8 روابط.',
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
  ]),
}
