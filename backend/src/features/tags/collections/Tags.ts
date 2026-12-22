import type { CollectionConfig } from 'payload'

import {
  adminFieldOnly,
  adminOnly,
  anyone,
  hiddenFromAuthors,
  staffOnly,
} from '../../../access'
import {
  enforceTagKey,
  guardTagDelete,
  purgeTagAfterChange,
  purgeTagAfterDelete,
  validateTag,
} from '../hooks/tags'

export const Tags: CollectionConfig = {
  slug: 'tags',
  labels: {
    singular: 'وسم',
    plural: 'الوسوم',
  },
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'description', 'updatedAt'],
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/TaxonomyGallery',
          exportName: 'TaxonomyGallery',
          clientProps: { kind: 'tags' },
        },
      ],
    },
    group: 'المحتوى',
    listSearchableFields: ['title', 'slug', 'aliases'],
    description:
      'وسوم وكلمات مفتاحية مُدارة (بدون # في الاسم). الكتّاب ينشئون وسومًا ويستخدمونها في مقالاتهم، والمسؤول فقط يعدّل البيانات أو يحذف. تظهر صفحة الوسم في البحث بعد إضافة وصف و3 مقالات منشورة على الأقل.',
  },
  access: {
    read: anyone,
    create: staffOnly,
    update: adminOnly,
    delete: adminOnly,
    readVersions: adminOnly,
  },
  hooks: {
    beforeValidate: [validateTag],
    beforeChange: [enforceTagKey],
    beforeDelete: [guardTagDelete],
    afterChange: [purgeTagAfterChange],
    afterDelete: [purgeTagAfterDelete],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'اسم الوسم',
      required: true,
      maxLength: 60,
      admin: {
        description:
          'اكتب الاسم بدون # (تتم إزالة أي # تلقائيًا). تُرفض الأسماء المكررة باختلاف رسم الحروف مثل «أخبار» و«اخبار».',
      },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'الرابط المختصر (slug)',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description:
          'يُنشأ تلقائيًا بالعربية من الاسم عند الإنشاء (مع لاحقة -2 و-3 عند التكرار). تعديله للمسؤول فقط ولا يتغير تلقائيًا عند تغيير الاسم.',
      },
      access: {
        update: adminFieldOnly,
      },
    },
    {
      name: 'key',
      type: 'text',
      label: 'المفتاح المُوحَّد',
      required: true,
      unique: true,
      index: true,
      admin: {
        hidden: true,
        readOnly: true,
        description: 'يُحسب على الخادم من الاسم بعد توحيد رسم الحروف؛ يمنع التكرار الإملائي.',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'وصف الوسم',
      maxLength: 300,
      admin: {
        description:
          'وصف اختياري يظهر في صفحة الوسم. وجود وصف مع 3 مقالات منشورة على الأقل يجعل الصفحة قابلة للفهرسة.',
      },
    },
    {
      name: 'aliases',
      type: 'text',
      label: 'كلمات مفتاحية بديلة',
      hasMany: true,
      admin: {
        description:
          'حتى 10 صيغ بديلة (كل صيغة حتى 40 حرفًا) للبحث فقط؛ لا تظهر للقراء ولا تُنشئ صفحات. اكتبها بدون #.',
      },
    },
  ],
}
