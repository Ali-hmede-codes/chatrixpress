import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { searchPlugin } from '@payloadcms/plugin-search'
import { seoPlugin } from '@payloadcms/plugin-seo'
import type { Field, Plugin } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors, isAdminUser, redirectsRead } from '../access'
import {
  contactFormSubmissionCreate,
  validateContactFormSubmission,
} from '../features/contact-form/hooks'
import { priorityForArticle } from '../features/search/lib/search'
import { searchBeforeSync } from '../features/search/lib/sync'
import {
  purgeRedirectAfterChange,
  purgeRedirectAfterDelete,
  validateRedirect,
} from '../hooks/redirects'
import { absoluteUrl, articlePath, getServerUrl, pagePath } from '../lib/urls'

const SEO_TAB_LABEL = 'في Google'

/** The SEO plugin always calls its tab «SEO»; give it a name editors know. */
const nameSeoTab: Plugin = (config) => ({
  ...config,
  collections: config.collections?.map((collection) => {
    const [first, ...rest] = collection.fields
    if (first?.type !== 'tabs' || !first.tabs.some((tab) => tab.label === 'SEO')) return collection
    const tabs = first.tabs.map((tab) =>
      tab.label === 'SEO' ? { ...tab, label: SEO_TAB_LABEL } : tab,
    )
    return { ...collection, fields: [{ ...first, tabs }, ...rest] }
  }),
})

/** Arabic labels/help for the Payload SEO plugin's `meta` group fields. */
function localizeSeoFields({ defaultFields }: { defaultFields: Field[] }): Field[] {
  const fields = defaultFields.map((field) => {
    if (!field || typeof field !== 'object' || !('name' in field)) return field
    const named = field as unknown as Field & {
      name?: string
      label?: unknown
      admin?: Record<string, unknown>
      hooks?: Record<string, unknown>
    }
    const admin = { ...(named.admin ?? {}) }
    switch (named.name) {
      case 'title':
        return {
          ...named,
          label: 'عنوان SEO',
          hooks: { ...(named.hooks ?? {}), beforeDuplicate: [() => null] },
          admin: {
            ...admin,
            description:
              'للمقالات: يُملأ تلقائيًا من عنوان المقال عند الحفظ ويُحدَّث معه. عدّله يدويًا لتجاوزه أو امسحه ليعود تلقائيًا. للصفحات: اتركه فارغًا ليُستخدم عنوان الصفحة تلقائيًا.',
          },
        } as Field
      case 'description':
        return {
          ...named,
          label: 'وصف SEO',
          hooks: { ...(named.hooks ?? {}), beforeDuplicate: [() => null] },
          admin: {
            ...admin,
            description:
              'للمقالات: يُملأ تلقائيًا من الملخص (حتى 160 حرفًا) ويُحدَّث معه. عدّله يدويًا أو امسحه ليعود تلقائيًا. للصفحات: اتركه فارغًا ليُستخدم نص الصفحة تلقائيًا.',
          },
        } as Field
      case 'image':
        return {
          ...named,
          label: 'صورة المشاركة',
          hooks: { ...(named.hooks ?? {}), beforeDuplicate: [() => null] },
          admin: {
            ...admin,
            description:
              'للمقالات: تُملأ تلقائيًا من صورة الغلاف ويُحدَّث معها. اختر صورة أخرى لتجاوزها أو امسحها لتعود إلى الغلاف. للصفحات: اتركها فارغة لاستخدام أول وسائط ثم الصورة الافتراضية.',
          },
        } as Field
      case 'preview':
        return { ...named, label: 'معاينة الرابط' } as Field
      case 'overview':
        return { ...named, label: 'ملخص SEO' } as Field
      default:
        return field
    }
  })

  const keywords: Field = {
    name: 'keywords',
    type: 'text',
    label: 'الكلمات المفتاحية (meta keywords)',
    maxLength: 1000,
    hooks: { beforeDuplicate: [() => null] },
    admin: {
      description:
        'للمقالات: تُملأ تلقائيًا من وسوم المقال وتُحدَّث معها. عدّلها يدويًا لتجاوزها (كلمات مفصولة بفواصل)، أو امسحها لتعود إلى الوسوم. للصفحات: اكتب كلمات مفصولة بفواصل أو اتركه فارغًا.',
    },
  }

  const descriptionIndex = fields.findIndex(
    (field) => 'name' in field && field.name === 'description',
  )
  if (descriptionIndex >= 0) {
    return [
      ...fields.slice(0, descriptionIndex + 1),
      keywords,
      ...fields.slice(descriptionIndex + 1),
    ]
  }
  return [...fields, keywords]
}

/**
 * Plugin stack wired into payload.config.ts. Order matters:
 * 1. Nested Docs extends categories (before sanitize);
 * 2. Redirects adds the admin-only redirects collection + resolver context read;
 * 3. Search adds the normalized `search` collection and article sync hooks;
 * 4. Form Builder adds `forms` + `form-submissions` (upload/payment disabled);
 * 5. SEO appends the optional `meta` override group to articles and pages.
 */
export const plugins = [
  nestedDocsPlugin({
    collections: ['categories'],
    generateLabel: (_docs, currentDoc) =>
      typeof currentDoc?.title === 'string' ? currentDoc.title : '',
    // Verified in plugin-nested-docs 3.97: `docs` is the ancestor chain and
    // already includes the current document as its last element.
    generateURL: (docs) => {
      const slugs = docs
        .map((doc) => (typeof doc?.slug === 'string' ? doc.slug.trim() : ''))
        .filter(Boolean)
      return slugs.length > 0
        ? `/category/${slugs.map((slug) => encodeURIComponent(slug)).join('/')}`
        : '/category'
    },
  }),

  redirectsPlugin({
    overrides: {
      labels: {
        singular: 'تحويل',
        plural: 'التحويلات',
      },
      access: {
        read: redirectsRead,
        create: adminOnly,
        update: adminOnly,
        delete: adminOnly,
        readVersions: adminOnly,
      },
      admin: {
        hideAPIURL: true,
        group: 'الإدارة',
        useAsTitle: 'from',
        defaultColumns: ['from', 'to', 'type', 'updatedAt'],
        components: {
          beforeListTable: [
            {
              path: '@/components/admin/RecordGallery',
              exportName: 'RecordGallery',
              clientProps: { kind: 'redirects' },
            },
          ],
        },
        description:
          'تحويلات دائمة (301) أو مؤقتة (302) للمسارات القديمة. تُطبَّق فقط بعد عدم وجود صفحة/مقال/تصنيف/وسم حقيقي على المسار الحالي.',
      },
      hooks: {
        beforeValidate: [validateRedirect],
        afterChange: [purgeRedirectAfterChange],
        afterDelete: [purgeRedirectAfterDelete],
      },
      fields: ({ defaultFields }) => {
        const fromDefault = defaultFields.find(
          (field) => 'name' in field && field.name === 'from',
        )
        const baseFrom =
          fromDefault && typeof fromDefault === 'object'
            ? (fromDefault as Field & Record<string, unknown>)
            : undefined
        const customFields: Field[] = [
          {
            ...(baseFrom ?? { name: 'from', type: 'text' }),
            name: 'from',
            type: 'text',
            label: 'من (المسار القديم)',
            required: true,
            unique: true,
            index: true,
            admin: {
              description:
                'مسار داخلي يبدأ بـ «/» بدون استعلام أو مسافات، مثل /tag/قديم أو /articles/123. لا يستخدم /admin أو /api أو /next.',
            },
          } as Field,
          {
            name: 'to',
            type: 'text',
            label: 'إلى (المسار الجديد)',
            required: true,
            admin: {
              description:
                'مسار داخلي يبدأ بـ «/» (مثل /article/123/عنوان-الخبر) أو رابط https:// كامل. لا يُسمح بـ javascript: أو //. خطوة واحدة فقط (بدون سلاسل).',
            },
          },
          {
            name: 'type',
            type: 'select',
            label: 'نوع التحويل',
            required: true,
            defaultValue: '301',
            options: [
              { label: 'دائم (301 → 308 في المتصفح)', value: '301' },
              { label: 'مؤقت (302 → 307 في المتصفح)', value: '302' },
            ],
            admin: {
              description: 'الدائم يحفظ ترتيب البحث للمسار القديم؛ استخدمه عند تغيير الروابط نهائيًا.',
            },
          },
        ]
        return customFields
      },
    },
  }),

  searchPlugin({
    collections: ['articles'],
    syncDrafts: false,
    deleteDrafts: true,
    reindexBatchSize: 50,
    defaultPriorities: {
      // Verified in 3.97: defaultPriorities functions receive the document itself.
      articles: (doc) => priorityForArticle(doc),
    },
    beforeSync: searchBeforeSync,
    searchOverrides: {
      labels: {
        singular: 'نتيجة بحث',
        plural: 'فهرس البحث',
      },
      access: {
        // Admins see the whole index; guests only see rows whose publishedAt
        // has arrived, matching the public article read constraint.
        read: ({ req }) =>
          isAdminUser(req.user)
            ? true
            : { publishedAt: { less_than_equal: new Date().toISOString() } },
        create: adminOnly,
        update: adminOnly,
        delete: adminOnly,
        readVersions: adminOnly,
      },
      admin: {
        hideAPIURL: true,
        group: 'المحتوى',
        hidden: hiddenFromAuthors,
        useAsTitle: 'title',
        defaultColumns: ['title', 'doc', 'categoryTitle', 'publishedAt', 'rank'],
        components: {
          beforeListTable: [
            {
              path: '@/components/admin/RecordGallery',
              exportName: 'RecordGallery',
              clientProps: { kind: 'search' },
            },
          ],
          views: {
            list: {
              actions: [
                {
                  path: '@payloadcms/plugin-search/client#ReindexButton',
                  serverProps: {
                    collectionLabels: {
                      articles: { singular: 'مقال', plural: 'المقالات' },
                    },
                    searchCollections: ['articles'],
                    searchSlug: 'search',
                  },
                },
              ],
            },
          },
        },
        description:
          'فهرس بحث تلقائي للمقالات المنشورة فقط (لا مسودات). يُحدَّث تلقائيًا عند النشر/التحديث/الحذف؛ يمكن للمسؤول إعادة الفهرسة من زر «إعادة الفهرسة».',
      },
      fields: ({ defaultFields }) => {
        const relabeled = defaultFields.map((field) => {
          if (!field || typeof field !== 'object' || !('name' in field)) return field
          const named = field as Field & { name?: string; admin?: Record<string, unknown> }
          if (named.name === 'title') {
            return { ...named, label: 'العنوان' } as Field
          }
          if (named.name === 'priority') {
            return {
              ...named,
              label: 'الأولوية (من إضافة البحث)',
              admin: { ...(named.admin ?? {}), hidden: true },
            } as Field
          }
          if (named.name === 'doc') {
            return { ...named, label: 'المقال' } as Field
          }
          return field
        })
        return [
          ...relabeled,
          {
            name: 'excerpt',
            type: 'text',
            label: 'الملخص',
            admin: { readOnly: true },
          },
          {
            name: 'titleNorm',
            type: 'text',
            label: 'العنوان (مُطبَّع للبحث)',
            admin: { readOnly: true, hidden: true },
          },
          {
            name: 'excerptNorm',
            type: 'text',
            label: 'الملخص (مُطبَّع للبحث)',
            admin: { readOnly: true, hidden: true },
          },
          {
            name: 'contentNorm',
            type: 'text',
            label: 'النص (مُطبَّع للبحث)',
            admin: { readOnly: true, hidden: true },
          },
          {
            name: 'tagsNorm',
            type: 'text',
            label: 'الوسوم (مُطبَّعة للبحث)',
            admin: { readOnly: true, hidden: true },
          },
          {
            name: 'publishedAt',
            type: 'date',
            label: 'تاريخ النشر',
            index: true,
            admin: { readOnly: true },
          },
          {
            name: 'categoryTitle',
            type: 'text',
            label: 'اسم التصنيف',
            admin: { readOnly: true },
          },
          {
            name: 'rank',
            type: 'number',
            label: 'الترتيب التحريري (مميز 10 / رائج 5 / عادي 1)',
            index: true,
            defaultValue: 1,
            admin: { readOnly: true },
          },
        ]
      },
    },
  }),

  formBuilderPlugin({
    fields: {
      payment: false,
      upload: false,
    },
    formOverrides: {
      labels: {
        singular: 'نموذج',
        plural: 'النماذج',
      },
      access: {
        read: anyone,
        create: adminOnly,
        update: adminOnly,
        delete: adminOnly,
        readVersions: adminOnly,
      },
      admin: {
        hideAPIURL: true,
        group: 'النماذج',
        useAsTitle: 'title',
        hidden: hiddenFromAuthors,
        components: {
          beforeListTable: [
            {
              path: '@/components/admin/RecordGallery',
              exportName: 'RecordGallery',
              clientProps: { kind: 'forms' },
            },
          ],
        },
        description:
          'تعريف نماذج الموقع (مثل نموذج التواصل: الاسم، البريد، الموضوع، الرسالة، الموافقة). لا توجد رفع ملفات أو مدفوعات.',
      },
    },
    formSubmissionOverrides: {
      labels: {
        singular: 'رسالة نموذج',
        plural: 'رسائل النماذج',
      },
      access: {
        create: contactFormSubmissionCreate,
        read: adminOnly,
        update: adminOnly,
        delete: adminOnly,
      },
      admin: {
        hideAPIURL: true,
        group: 'النماذج',
        hidden: hiddenFromAuthors,
        defaultColumns: ['form', 'createdAt'],
        components: {
          beforeListTable: [
            {
              path: '@/components/admin/RecordGallery',
              exportName: 'RecordGallery',
              clientProps: { kind: 'form-submissions' },
            },
          ],
        },
        description:
          'رسائل الزوار المرسلة عبر النماذج. تُحفظ في قاعدة البيانات ويطّلع عليها المسؤول فقط. تُرفض الكتابة عندما تكون ميزة نموذج التواصل متوقفة.',
      },
      hooks: {
        beforeValidate: [validateContactFormSubmission],
      },
    },
  }),

  seoPlugin({
    collections: ['articles', 'pages'],
    uploadsCollection: 'media',
    // Article and page fields sit in our content tab; the plugin appends its
    // SEO fields as a separate tab so the writing form stays short.
    tabbedUI: true,
    fields: localizeSeoFields,
    generateURL: ({ doc, collectionConfig, req }) => {
      const record = (doc ?? {}) as Record<string, unknown>
      const slug = typeof record.slug === 'string' ? record.slug.trim() : ''
      const id = record.id
      let path = ''
      if (collectionConfig?.slug === 'articles') {
        if (typeof id !== 'string' && typeof id !== 'number') return ''
        path = articlePath({ id, slug })
      } else if (collectionConfig?.slug === 'pages') {
        if (!slug) return ''
        path = pagePath(slug)
      } else {
        return ''
      }
      const base =
        (req?.payload?.config as { serverURL?: string } | undefined)?.serverURL ||
        getServerUrl()
      return absoluteUrl(path, base)
    },
  }),
  nameSeoTab,
]
