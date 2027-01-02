import type { CollectionConfig, Field, FieldAccess } from 'payload'

import {
  adminFieldOnly,
  adminOnly,
  adminOnlyCondition,
  articlesRead,
  articlesUpdate,
  staffOnly,
} from '../access'
import { ARTICLE_STEPS } from '../components/admin/article-steps'
import { choiceButtons } from '../components/admin/field-components'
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

/** A piece of the editor that stores nothing. */
const editorPart = (name: string, file: string, exportName: string): Field => ({
  name,
  type: 'ui',
  admin: {
    components: { Field: { path: `@/components/admin/${file}`, exportName } },
    disableBulkEdit: true,
    disableListColumn: true,
  },
})

/*
 * The form is four short steps (ADR-0041): write, picture, category, publish.
 * They are unnamed tabs, so field paths and the database stay as they were.
 */
const writeStepFields: Field[] = [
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
      placeholder: 'اكتب عنوان الخبر',
    },
  },
  {
    name: 'content',
    type: 'richText',
    label: 'نص المقال',
  },
  editorPart('editorStats', 'ArticleEditorStats', 'ArticleEditorStats'),
  {
    name: 'excerpt',
    type: 'textarea',
    label: 'الملخص (اختياري)',
    admin: {
      components: textLimit('excerpt'),
      description: 'يظهر تحت العنوان في البطاقات. إن تركته فارغًا نكتبه من أول المقال.',
    },
  },
]

const mediaStepFields: Field[] = [
  {
    name: 'coverImage',
    type: 'upload',
    relationTo: 'media',
    label: 'صورة الغلاف',
    // Required by validateArticlePublish. `required: true` would also refuse drafts.
    admin: {
      components: {
        Field: { path: '@/components/admin/CoverImageField', exportName: 'CoverImageField' },
      },
      description: 'صورة JPG أو PNG أو WebP أو AVIF، وليست فيديو. لا يُنشر المقال بدونها.',
    },
  },
  {
    name: 'coverCaption',
    type: 'text',
    label: 'تعليق تحت الصورة (اختياري)',
    admin: { components: textLimit('coverCaption') },
  },
  {
    type: 'collapsible',
    label: 'إضافة فيديو (اختياري)',
    admin: { initCollapsed: true },
    fields: [
      {
        name: 'videoFile',
        type: 'upload',
        relationTo: 'videos',
        label: 'ملف فيديو من جهازك',
        admin: {
          description: `MP4 أو WebM أو Ogg حتى ${VIDEO_MAX_UPLOAD_MB} ميغابايت. يظهر في أعلى المقال.`,
        },
      },
      {
        name: 'videoUrl',
        type: 'text',
        label: 'أو رابط فيديو',
        admin: {
          components: textLimit('videoUrl'),
          description:
            'رابط HTTPS من YouTube أو Vimeo أو ملف MP4/WebM/Ogg مباشر. يُستخدم إن لم ترفع ملفًا.',
        },
      },
      {
        name: 'videoTitle',
        type: 'text',
        label: 'عنوان الفيديو (اختياري)',
        admin: { components: textLimit('videoTitle') },
      },
    ],
  },
]

const categoryStepFields: Field[] = [
  {
    name: 'category',
    type: 'relationship',
    relationTo: 'categories',
    label: 'التصنيف',
    index: true,
    admin: {
      components: {
        Field: { path: '@/components/admin/CategoryPicker', exportName: 'CategoryPicker' },
      },
      description: 'اضغط على القسم الذي يظهر فيه المقال. لا يُنشر المقال بدونه.',
    },
  },
  articleTagsField as Field,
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
      components: { Field: choiceButtons },
      description: 'التحليل والرأي والمقابلة تظهر عليها شارة بنوعها.',
    },
  },
]

/** Publishing, where the article is promoted, and the options few editors touch. */
const publishStepFields: Field[] = [
  editorPart('review', 'ArticleSteps', 'ArticleReview'),
  ...(breakingFields as Field[]),
  {
    name: 'featured',
    type: 'checkbox',
    label: 'خبر مميز',
    defaultValue: false,
    index: true,
    access: adminWriteAccess,
    hooks: {
      // Duplicate-as-draft starts unfeatured until an admin chooses otherwise.
      beforeDuplicate: [() => false],
    },
    admin: {
      condition: adminOnlyCondition,
      description: 'يعطيه أولوية في البحث وفي «رائج الآن».',
    },
  },
  ...(trendingFields as Field[]),
  {
    type: 'collapsible',
    label: 'الرابط وتاريخ النشر',
    admin: { initCollapsed: true },
    fields: [
      {
        name: 'slug',
        type: 'text',
        label: 'الرابط المختصر',
        index: true,
        hooks: {
          // Emptying the copied slug lets validateArticleSlug regenerate it from
          // the duplicated title (beforeValidate on create).
          beforeDuplicate: [() => ''],
        },
        admin: {
          components: textLimit('slug'),
          description: 'يُكتب تلقائيًا من العنوان إن تركته فارغًا.',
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
          description: 'يُسجَّل تلقائيًا عند أول نشر. غيّره فقط لخبر قديم.',
        },
      },
    ],
  },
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

const stepFields = [writeStepFields, mediaStepFields, categoryStepFields, publishStepFields]

const articleFields: Field[] = [
  // Must stay first: ARTICLE_TABS_PATH points here, and the SEO plugin adds its tab to it.
  {
    type: 'tabs',
    tabs: stepFields.map((fields, index) => ({ label: ARTICLE_STEPS[index], fields })),
  },
  editorPart('stepBar', 'ArticleSteps', 'ArticleStepBar'),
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
        {
          path: '@/components/admin/ArticleGallery',
          exportName: 'ArticleGallery',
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
