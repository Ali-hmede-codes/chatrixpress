import type { CollectionConfig, Field, FieldAccess } from 'payload'

import {
  adminFieldOnly,
  adminOnly,
  adminOnlyCondition,
  articlesRead,
  articlesUpdate,
  staffOnly,
} from '../access'
import { breakingFields } from '../features/breaking/fields'
import { articleTagsField } from '../features/tags/fields/articleTags'
import { trendingFields } from '../features/trending/fields'
import { relatedArticlesFields } from '../features/related-articles/fields'
import { VIDEO_MAX_UPLOAD_MB } from '../lib/video'
import { ARTICLE_TEXT_LIMITS, type LimitedArticleField } from '../lib/article-limits'
import { buildPreviewUrl } from '../lib/preview'
import { articlePath } from '../lib/urls'
import {
  authorPublishGuard,
  autoFillArticleExcerpt,
  autoFillArticleSeo,
  enforceArticleFields,
  logArticleAuditAfterChange,
  purgeArticleAfterChange,
  purgeArticleAfterDelete,
  validateArticlePublish,
  validateArticleRelations,
  validateArticleSlug,
  validateArticleTextLimits,
} from '../hooks/articles'
import { announceArticle, rememberLiveArticle } from '../features/webhooks/hooks'

/** Admin-only fields per docs/04 and docs/05. */
const adminWriteAccess = {
  create: adminFieldOnly,
  update: adminFieldOnly,
}

/**
 * The author id/name is public through the dedicated author projection, and
 * the id is needed for byline links. Field-level read is intentionally open;
 * Users collection access keeps email and other account fields private.
 */
const articleAuthorFieldRead: FieldAccess = () => true

/** Shows the box's maximum, a live count and an error under it (limits: lib/article-limits). */
const textLimit = (name: LimitedArticleField) => ({
  afterInput: [
    {
      path: '@/components/admin/TextLimit',
      exportName: 'TextLimit',
      clientProps: { max: ARTICLE_TEXT_LIMITS[name] },
    },
  ],
})

/**
 * The fields an editor actually needs. Everything else (slug, dates, editorial
 * flags, SEO) lives in the collapsed-by-tab sections or is automatic. This is
 * the owner-requested simplified article form (ADR-0010).
 */
const articleContentFields: Field[] = [
  {
    name: 'title',
    type: 'text',
    label: 'العنوان',
    hooks: {
      // Built-in duplicate creates a draft copy; make its title clearly distinct.
      beforeDuplicate: [
        ({ value }) => {
          if (typeof value !== 'string' || !value.trim()) return value
          const suffix = ' - نسخة'
          const room = ARTICLE_TEXT_LIMITS.title - suffix.length
          return `${Array.from(value.trim()).slice(0, room).join('')}${suffix}`
        },
      ],
    },
    admin: {
      components: textLimit('title'),
      description: 'عنوان الخبر الرئيسي. يمكن حفظ المسودة بدونه.',
    },
  },
  {
    name: 'excerpt',
    type: 'textarea',
    label: 'الملخص',
    admin: {
      components: textLimit('excerpt'),
      description:
        'اختياري: يظهر في البطاقات ووصفًا لمحركات البحث. إن تُرك فارغًا يُكتب تلقائيًا من أول نص المقال.',
    },
  },
  {
    name: 'content',
    type: 'richText',
    label: 'نص المقال',
    admin: {
      description:
        'نص المقال. استخدم الشريط العلوي أو اكتب / لإدراج عناوين وصور وفيديو. مطلوب عند النشر.',
    },
  },
  {
    name: 'editorStats',
    type: 'ui',
    admin: {
      components: {
        Field: {
          path: '@/components/admin/ArticleEditorStats',
          exportName: 'ArticleEditorStats',
        },
      },
      disableBulkEdit: true,
      disableListColumn: true,
    },
  },
]

/**
 * What an article needs before publishing, shown beside the text (below it on
 * phones). `position: 'sidebar'` only works for top-level fields, and moving
 * them out of the unnamed tab changes neither their data path nor the schema.
 */
const articleSidebarFields: Field[] = [
  {
    name: 'coverImage',
    type: 'upload',
    relationTo: 'media',
    label: 'صورة الغلاف',
    admin: {
      position: 'sidebar',
      description: 'الصورة الرئيسية للمقال. مطلوبة قبل النشر؛ يمكن رفعها مباشرة من هنا.',
    },
  },
  {
    name: 'category',
    type: 'relationship',
    relationTo: 'categories',
    label: 'التصنيف الرئيسي',
    index: true,
    admin: {
      position: 'sidebar',
      description: 'تصنيف واحد رئيسي للمقال. مطلوب عند النشر.',
    },
  },
  {
    ...articleTagsField,
    admin: { ...articleTagsField.admin, position: 'sidebar' },
  } as Field,
  {
    name: 'videoFile',
    type: 'upload',
    relationTo: 'videos',
    label: 'فيديو (رفع مباشر)',
    admin: {
      position: 'sidebar',
      description: `اختياري: ارفع فيديو MP4 أو WebM أو Ogg حتى ${VIDEO_MAX_UPLOAD_MB} ميغابايت ليظهر مشغّله في أعلى المقال.`,
    },
  },
]

/** Options most editors rarely change, kept out of the main writing flow. */
const articleAdvancedFields: Field[] = [
  {
    name: 'slug',
    type: 'text',
    label: 'الرابط المختصر (slug)',
    index: true,
    hooks: {
      // Emptying the copied slug lets validateArticleSlug regenerate it from
      // the duplicated title (beforeValidate on create).
      beforeDuplicate: [() => ''],
    },
    admin: {
      components: textLimit('slug'),
      description:
        'يُنشأ تلقائيًا من العنوان عند تركه فارغًا. الرابط النهائي /article/{id}/{slug}.',
    },
  },
  {
    name: 'coverCaption',
    type: 'text',
    label: 'تعليق صورة الغلاف',
    admin: {
      components: textLimit('coverCaption'),
      description: 'اختياري: يظهر أسفل صورة الغلاف.',
    },
  },
  {
    name: 'videoUrl',
    type: 'text',
    label: 'رابط الفيديو',
    admin: {
      components: textLimit('videoUrl'),
      description:
        'اختياري: رابط HTTPS من YouTube أو Vimeo أو ملف MP4/WebM/Ogg مباشر. يُستخدم إن لم يُرفع فيديو.',
    },
  },
  {
    name: 'videoTitle',
    type: 'text',
    label: 'عنوان الفيديو',
    admin: {
      components: textLimit('videoTitle'),
      description: 'اختياري: يظهر كعنوان للمشغّل.',
    },
  },
  {
    name: 'articleType',
    type: 'select',
    label: 'نوع المقال',
    defaultValue: 'news',
    options: [
      { label: 'خبر', value: 'news' },
      { label: 'تحليل', value: 'analysis' },
      { label: 'رأي', value: 'opinion' },
      { label: 'مقابلة', value: 'interview' },
    ],
    admin: {
      description: 'نوع تحريري يحدد شارة النوع ونوع البيانات المنظمة. الافتراضي خبر.',
    },
  },
  {
    name: 'publishedAt',
    type: 'date',
    label: 'تاريخ النشر',
    index: true,
    access: adminWriteAccess,
    hooks: {
      // Duplicate-as-draft must not inherit the original publication date.
      beforeDuplicate: [() => null],
    },
    admin: {
      date: {
        pickerAppearance: 'dayAndTime',
      },
      condition: adminOnlyCondition,
      description: 'يُضبط تلقائيًا عند أول نشر. عدّله لتأريخ خبر قديم.',
    },
  },
  {
    name: 'featured',
    type: 'checkbox',
    label: 'مميز',
    defaultValue: false,
    index: true,
    access: adminWriteAccess,
    hooks: {
      // Duplicate-as-draft starts unfeatured until an admin chooses otherwise.
      beforeDuplicate: [() => false],
    },
    admin: {
      condition: adminOnlyCondition,
      description: 'اختيار تحريري: يرشّح المقال للخبر الرئيسي في الرئيسية.',
    },
  },
  ...(breakingFields as Field[]),
  ...(trendingFields as Field[]),
]

/**
 * Automatic/legacy fields stay in the schema (no data loss, no destructive
 * migration) but are not part of the editor: author byline is server-set and
 * related articles are now chosen automatically.
 */
const articleHiddenFields: Field[] = [
  {
    name: 'author',
    type: 'relationship',
    relationTo: 'users',
    label: 'الكاتب',
    index: true,
    access: {
      create: adminFieldOnly,
      update: adminFieldOnly,
      read: articleAuthorFieldRead,
    },
    admin: {
      hidden: true,
      readOnly: true,
      description: 'يُضبط تلقائيًا على المستخدم الذي ينشئ المقال.',
    },
  },
  {
    name: 'authorName',
    type: 'text',
    label: 'اسم الكاتب (للعرض)',
    maxLength: 120,
    access: {
      ...adminWriteAccess,
      read: () => true,
    },
    admin: {
      hidden: true,
      readOnly: true,
      description: 'لقطة تلقائية من اسم الكاتب للتوقيع وبيانات JSON-LD.',
    },
  },
  ...(relatedArticlesFields as Field[]),
]

const articleFields: Field[] = [
  {
    type: 'tabs',
    tabs: [
      { label: 'المقال', fields: articleContentFields },
      { label: 'خيارات متقدمة', fields: articleAdvancedFields },
    ],
  },
  ...articleSidebarFields,
  ...articleHiddenFields,
]

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: {
    singular: 'مقال',
    plural: 'المقالات',
  },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'authorName', '_status', 'publishedAt', 'updatedAt'],
    listSearchableFields: ['title', 'excerpt', 'slug', 'authorName'],
    group: 'المحتوى',
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/ArticleStatusTabs',
          exportName: 'ArticleStatusTabs',
        },
      ],
    },
    preview: (doc) => {
      const id = doc?.id
      if (typeof id !== 'string' && typeof id !== 'number') return null
      return buildPreviewUrl(
        articlePath({
          id,
          slug: typeof doc.slug === 'string' ? doc.slug : '',
        }),
      )
    },
    description:
      'اكتب العنوان والنص، ثم أضف صورة الغلاف والتصنيف. الرابط والكاتب والتاريخ وSEO تُضبط تلقائيًا.',
  },
  access: {
    read: articlesRead,
    create: staffOnly,
    update: articlesUpdate,
    delete: adminOnly,
    readVersions: adminOnly,
  },
  versions: {
    drafts: {
      schedulePublish: true,
    },
    maxPerDoc: 20,
  },
  indexes: [
    { fields: ['_status', 'publishedAt'] },
    { fields: ['_status', 'category', 'publishedAt'] },
    { fields: ['_status', 'featured', 'publishedAt'] },
    { fields: ['_status', 'breaking', 'publishedAt'] },
    { fields: ['_status', 'trending', 'publishedAt'] },
    { fields: ['_status', 'trending', 'trendingUntil'] },
  ],
  hooks: {
    beforeOperation: [authorPublishGuard],
    beforeValidate: [validateArticleSlug, autoFillArticleExcerpt, autoFillArticleSeo],
    beforeChange: [
      enforceArticleFields,
      validateArticleRelations,
      validateArticlePublish,
      validateArticleTextLimits,
      rememberLiveArticle,
    ],
    afterChange: [purgeArticleAfterChange, logArticleAuditAfterChange, announceArticle],
    afterDelete: [purgeArticleAfterDelete],
  },
  fields: articleFields,
}
