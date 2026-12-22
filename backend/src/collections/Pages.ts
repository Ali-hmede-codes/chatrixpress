import type { Access, Block, CollectionConfig } from 'payload'

import { adminOnly, isAdminUser, isStaffUser } from '../access'
import {
  purgePageAfterChange,
  purgePageAfterDelete,
  validatePageLayout,
  validatePageSlug,
} from '../hooks/pages'
import { buildPreviewUrl } from '../lib/preview'
import { pagePath } from '../lib/urls'

/**
 * Pages read access (docs/04 section 8): admins read everything (incl. drafts);
 * everyone else — anonymous and authors — reads published pages only, never
 * drafts. Authors have no admin access to pages (hidden from their nav).
 */
const pagesRead: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  return { _status: { equals: 'published' } }
}

/** Hide pages/forms-related admin surfaces from authors (docs/05 section 5). */
const hiddenFromAuthors = ({ user }: { user: unknown }): boolean => !isAdminUser(user)

const contentBlock: Block = {
  slug: 'content',
  labels: {
    singular: 'محتوى نصي',
    plural: 'محتوى نصي',
  },
  fields: [
    {
      name: 'content',
      type: 'richText',
      label: 'المحتوى',
      required: true,
      admin: {
        description: 'نص الصفحة: فقرات وعناوين فرعية وقوائم وروابط آمنة.',
      },
    },
  ],
}

const mediaBlock: Block = {
  slug: 'media',
  labels: {
    singular: 'وسائط',
    plural: 'وسائط',
  },
  fields: [
    {
      name: 'media',
      type: 'upload',
      relationTo: 'media',
      label: 'الصورة أو الوسائط',
      required: true,
    },
    {
      name: 'caption',
      type: 'text',
      label: 'التعليق',
      maxLength: 300,
      admin: {
        description: 'نص اختياري يظهر أسفل الوسائط ويُستخدم كوصف بديل في بيانات SEO.',
      },
    },
  ],
}

const formBlock: Block = {
  slug: 'form',
  labels: {
    singular: 'نموذج',
    plural: 'نماذج',
  },
  fields: [
    {
      name: 'form',
      type: 'relationship',
      relationTo: 'forms',
      label: 'النموذج',
      required: true,
      admin: {
        description:
          'اختر نموذجًا من «النماذج». لا يظهر النموذج في الصفحة العامة إلا إذا كانت ميزة نموذج التواصل مفعّلة.',
      },
    },
  ],
}

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: 'صفحة',
    plural: 'الصفحات',
  },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    listSearchableFields: ['title', 'slug'],
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/PageGallery',
          exportName: 'PageGallery',
        },
      ],
    },
    group: 'المحتوى',
    hidden: hiddenFromAuthors,
    preview: (doc) => {
      const slug = typeof doc?.slug === 'string' ? doc.slug.trim() : ''
      if (!slug) return null
      return buildPreviewUrl(pagePath(slug))
    },
    description:
      'الصفحات الثابتة (من نحن، اتصل بنا، سياسة الخصوصية...). يظهر منها المنشور فقط على الرابط /{slug}. الروابط المحجوزة مثل article و search و tag غير مسموحة.',
  },
  access: {
    read: pagesRead,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
    readVersions: adminOnly,
  },
  versions: {
    drafts: {
      schedulePublish: true,
    },
    maxPerDoc: 20,
  },
  hooks: {
    beforeValidate: [validatePageSlug, validatePageLayout],
    afterChange: [purgePageAfterChange],
    afterDelete: [purgePageAfterDelete],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'عنوان الصفحة',
      required: true,
      maxLength: 160,
      admin: {
        description: 'يظهر كعنوان رئيسي (H1) ويُستخدم احتياطيًا في عنوان SEO.',
      },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'الرابط المختصر (slug)',
      required: true,
      unique: true,
      index: true,
      maxLength: 100,
      admin: {
        position: 'sidebar',
        description:
          'الرابط النهائي /{slug}. يُنشأ تلقائيًا من العنوان عند تركه فارغًا. حروف عربية/لاتينية وأرقام وشرطات فقط. الكلمات المحجوزة (article، category، tag، search، admin، api...) غير مسموحة.',
      },
    },
    {
      name: 'layout',
      type: 'blocks',
      label: 'مكوّنات الصفحة',
      required: true,
      labels: {
        singular: 'مكوّن',
        plural: 'مكوّنات الصفحة',
      },
      blocks: [contentBlock, mediaBlock, formBlock],
      admin: {
        description:
          'رتّب مكوّنات الصفحة: محتوى نصي، وسائط، أو نموذج. كتلة النموذج لا تُعرض إلا عند تفعيل ميزة نموذج التواصل.',
      },
    },
  ],
}
