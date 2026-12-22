import type { GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { purgeEverythingAfterSave, validateNavUrl } from '../hooks/globals'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'الترويسة',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'شعار الموقع وروابط التنقل. التصنيفات الرئيسية تُضاف تلقائيًا (حتى 8، والباقي داخل «المزيد»)، ويمكن ضبط موضعها من هنا وترتيبها من حقل ترتيب الظهور في الترويسة داخل كل تصنيف. الحفظ يمسح كاش الموقع بالكامل.',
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
      name: 'logo',
      type: 'relationship',
      relationTo: 'media',
      label: 'شعار الموقع',
      admin: {
        description: 'اختياري. عند تركه فارغًا يُعرض اسم الموقع نصًا.',
      },
    },
    {
      name: 'showCategories',
      type: 'checkbox',
      label: 'إضافة التصنيفات تلقائيًا إلى الترويسة',
      defaultValue: true,
      admin: {
        description:
          'تُؤخذ التصنيفات الرئيسية تلقائيًا بترتيبها. تظهر أول 8 تصنيفات، وما زاد ينتقل إلى قائمة «المزيد». التصنيفات الفرعية تظهر داخل قائمة منسدلة لكل تصنيف أب.',
      },
    },
    {
      name: 'categoriesPosition',
      type: 'select',
      label: 'موضع التصنيفات في الترويسة',
      defaultValue: 'after',
      options: [
        { label: 'بعد الروابط اليدوية', value: 'after' },
        { label: 'قبل الروابط اليدوية', value: 'before' },
        { label: 'التصنيفات فقط', value: 'only' },
      ],
      admin: {
        description:
          'اختر أين تظهر التصنيفات التلقائية. عند اختيار «التصنيفات فقط» تُخفى الروابط اليدوية من الترويسة.',
      },
    },
    {
      name: 'navItems',
      type: 'array',
      label: 'روابط إضافية',
      labels: {
        singular: 'رابط',
        plural: 'روابط',
      },
      maxRows: 8,
      admin: {
        initCollapsed: true,
        description:
          'روابط يدوية اختيارية تظهر بجانب التصنيفات التلقائية. حتى 8 روابط. استخدم مسارًا داخليًا مثل /about أو رابط https خارجي. الروابط المطابقة لمسار تصنيف تلقائي تُخفى تلقائيًا.',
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
}
