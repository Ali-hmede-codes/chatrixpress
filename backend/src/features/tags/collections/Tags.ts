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
      'كلمات تجمع المقالات التي تتحدث عن الموضوع نفسه.',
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
          'اكتبه بدون #.',
      },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'الرابط المختصر',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description:
          'يُكتب وحده من الاسم. لا يتغير إذا غيّرت الاسم.',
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
          'اختياري. الوسم الذي له وصف و3 مقالات منشورة يظهر في Google.',
      },
    },
    {
      name: 'aliases',
      type: 'text',
      label: 'كلمات مفتاحية بديلة',
      hasMany: true,
      admin: {
        description:
          'اختياري. كلمات أخرى يبحث بها الناس عن الوسم نفسه. لا يراها القرّاء.',
      },
    },
  ],
}
