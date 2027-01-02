import {
  createBreadcrumbsField,
  createParentField,
} from '@payloadcms/plugin-nested-docs'
import type { CollectionConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  preventCategoryCycles,
  purgeCategoryAfterChange,
  purgeCategoryAfterDelete,
  validateCategorySlug,
} from '../hooks/categories'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: 'تصنيف',
    plural: 'التصنيفات',
  },
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    useAsTitle: 'title',
    defaultColumns: ['title', 'navOrder', 'slug', 'parent', 'updatedAt'],
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/TaxonomyGallery',
          exportName: 'TaxonomyGallery',
          clientProps: { kind: 'categories' },
        },
      ],
    },
    group: 'المحتوى',
    description:
      'أقسام الموقع، مثل «سياسة» و«رياضة». يمكن وضع قسم داخل قسم.',
  },
  access: {
    read: anyone,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
    readVersions: adminOnly,
  },
  hooks: {
    beforeValidate: [validateCategorySlug],
    beforeChange: [preventCategoryCycles],
    afterChange: [purgeCategoryAfterChange],
    afterDelete: [purgeCategoryAfterDelete],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'اسم التصنيف',
      required: true,
      maxLength: 80,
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
          'اتركه فارغًا ليُكتب وحده. تغييره يغيّر رابط الصفحة.',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'الوصف',
      maxLength: 300,
      admin: {
        description: 'اختياري. يظهر في صفحة التصنيف.',
      },
    },
    {
      name: 'navOrder',
      type: 'number',
      label: 'الترتيب في قائمة الموقع',
      admin: {
        position: 'sidebar',
        description:
          'الرقم الأصغر يظهر أولًا. اتركه فارغًا للترتيب التلقائي.',
      },
    },
    // Nested Docs plugin detects these by name and populates breadcrumbs on save.
    createParentField('categories', {
      label: 'التصنيف الأب',
      admin: {
        position: 'sidebar',
        description: 'اتركه فارغًا إذا كان تصنيفًا رئيسيًا.',
      },
    }) as unknown as import('payload').Field,
    createBreadcrumbsField('categories', {
      label: 'المسار الهرمي',
      admin: {
        position: 'sidebar',
        description: 'يُحدَّث تلقائيًا من سلسلة التصنيفات الآباء.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'slug',
              type: 'text',
              label: 'المقطع',
              admin: { width: '50%', disabled: true },
            },
          ],
        },
      ],
    }) as unknown as import('payload').Field,
  ],
}
