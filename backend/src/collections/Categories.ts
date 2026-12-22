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
      'تصنيفات هرمية (رئيسية وفرعية). تغيير الرابط أو الأصل يغيّر روابط الصفحات؛ أضف تحويلات للمسارات القديمة عند الحاجة.',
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
      label: 'الرابط المختصر (slug)',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description:
          'يُنشأ تلقائيًا من الاسم عند تركه فارغًا. حروف عربية وأرقام وشرطات فقط. الكلمة page محجوزة.',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'الوصف',
      maxLength: 300,
      admin: {
        description: 'وصف اختياري يظهر في صفحة التصنيف وبيانات البحث.',
      },
    },
    {
      name: 'navOrder',
      type: 'number',
      label: 'ترتيب الظهور في الترويسة',
      admin: {
        position: 'sidebar',
        description:
          'الأصغر يظهر أولًا في قائمة التصنيفات والترويسة. اتركه فارغًا للترتيب التلقائي حسب تاريخ الإنشاء. يُستخدم أيضًا لترتيب التصنيفات الفرعية داخل القائمة المنسدلة.',
      },
    },
    // Nested Docs plugin detects these by name and populates breadcrumbs on save.
    createParentField('categories', {
      label: 'التصنيف الأب',
      admin: {
        position: 'sidebar',
        description: 'اتركه فارغًا لتصنيف رئيسي (المستوى الأول). يحدد المسار /category/الأب/الابن.',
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
