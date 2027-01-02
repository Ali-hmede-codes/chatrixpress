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
        description: 'اختياري. يظهر تحت الصورة أو الفيديو.',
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
          'يظهر النموذج إذا كان «نموذج التواصل» مشغّلًا في «تشغيل المزايا».',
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
      'صفحات مثل «من نحن» و«اتصل بنا» و«سياسة الخصوصية».',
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
        description: 'يظهر أعلى الصفحة.',
      },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'الرابط المختصر',
      required: true,
      unique: true,
      index: true,
      maxLength: 100,
      admin: {
        position: 'sidebar',
        description:
          'اتركه فارغًا ليُكتب وحده من العنوان.',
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
          'أضف ما تريده في الصفحة: نص أو صورة أو فيديو أو نموذج تواصل.',
      },
    },
  ],
}
