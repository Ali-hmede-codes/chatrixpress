import type {
  Access,
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionConfig,
  Where,
} from 'payload'

import { adminFieldOnly, getUserId, isAdminUser, isStaffUser, staffOnly } from '../../access'
import { purgeUrls } from '../../lib/cloudflare'
import { isSafeNavUrl } from '../../lib/validation'
import {
  HOME_DURATIONS,
  homeUntil,
  STORY_CAPTION_MAX,
  STORY_MAX_SLIDES,
  STORY_TITLE_MAX,
} from './lib/story'

/** Admins: every story. Authors: their own. Guests: the ones shown on the site. */
const storiesRead: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const where: Where = isStaffUser(req.user)
    ? { author: { equals: getUserId(req.user) } }
    : { published: { equals: true } }
  return where
}

const ownOrAdmin: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  if (!isStaffUser(req.user)) return false
  const own: Where = { author: { equals: getUserId(req.user) } }
  return own
}

const serverOnly = { create: () => false, update: () => false }

/** Sets the author, and starts the homepage time when a story appears. */
const stampStory: CollectionBeforeChangeHook = ({ data, operation, originalDoc, req }) => {
  if (operation === 'create' && !data.author) data.author = getUserId(req.user)
  const story = { ...originalDoc, ...data }
  if (!story.published) return data
  if (!originalDoc?.published || !story.publishedAt) data.publishedAt = new Date().toISOString()
  data.homeUntil = homeUntil(data.publishedAt ?? story.publishedAt, story.homeDuration)
  return data
}

/** `purgeUrls` never throws, so a cache problem cannot fail the save. */
const purgeStories = () => purgeUrls(['/', '/stories', '/sitemap.xml'])

const purgeAfterChange: CollectionAfterChangeHook = async ({ doc }) => {
  await purgeStories()
  return doc
}

const purgeAfterDelete: CollectionAfterDeleteHook = async ({ doc }) => {
  await purgeStories()
  return doc
}

/** One story: a circle on the homepage that opens up to ten slides (ADR-0039). */
export const Stories: CollectionConfig = {
  slug: 'stories',
  labels: { singular: 'قصة', plural: 'القصص' },
  defaultSort: '-createdAt',
  disableDuplicate: true,
  admin: {
    hideAPIURL: true,
    group: 'المحتوى',
    useAsTitle: 'title',
    defaultColumns: ['title', 'published', 'homeDuration', 'author', 'publishedAt'],
    listSearchableFields: ['title'],
    components: {
      beforeListTable: [{ path: '@/components/admin/StoryGallery', exportName: 'StoryGallery' }],
    },
    description:
      'قصص بالصور والفيديو مثل إنستغرام. تظهر دوائر أعلى الصفحة الرئيسية، وتبقى كلها في صفحة القصص ‎/stories.',
  },
  access: {
    read: storiesRead,
    create: staffOnly,
    update: ownOrAdmin,
    delete: ownOrAdmin,
  },
  hooks: {
    beforeChange: [stampStory],
    afterChange: [purgeAfterChange],
    afterDelete: [purgeAfterDelete],
  },
  indexes: [{ fields: ['published', 'publishedAt'] }],
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'عنوان القصة',
      required: true,
      maxLength: STORY_TITLE_MAX,
      admin: { description: 'عنوان قصير يظهر تحت الدائرة وأعلى القصة.' },
    },
    {
      name: 'slides',
      type: 'array',
      label: 'الصور والفيديوهات',
      labels: { singular: 'شريحة', plural: 'الشرائح' },
      required: true,
      // The form opens with one slide ready to fill.
      defaultValue: [{}],
      minRows: 1,
      maxRows: STORY_MAX_SLIDES,
      admin: {
        description: `أضف صورة أو فيديو في كل شريحة، حتى ${STORY_MAX_SLIDES} شرائح. الأفضل بالطول (1080×1920).`,
        components: {
          RowLabel: {
            path: '@/components/admin/AdminRowLabels',
            exportName: 'StorySlideRowLabel',
          },
        },
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              label: 'الصورة',
              validate: (value: unknown, { siblingData }: { siblingData?: unknown }) =>
                value || (siblingData as { video?: unknown } | undefined)?.video
                  ? true
                  : 'أضف صورة أو فيديو.',
              admin: { width: '50%', description: 'مع الفيديو تصبح هذه الصورة غلافًا له.' },
            },
            {
              name: 'video',
              type: 'upload',
              relationTo: 'videos' as never,
              label: 'الفيديو',
              admin: { width: '50%', description: 'ملف MP4 أو WebM. يبدأ بلا صوت.' },
            },
          ],
        },
        {
          name: 'caption',
          type: 'textarea',
          label: 'التعليق (اختياري)',
          maxLength: STORY_CAPTION_MAX,
          admin: { description: 'يظهر فوق الصورة أو الفيديو في الأسفل.' },
        },
        {
          name: 'url',
          type: 'text',
          label: 'الرابط (اختياري)',
          maxLength: 500,
          validate: (value: unknown) =>
            typeof value !== 'string' ||
            !value.trim() ||
            isSafeNavUrl(value) ||
            'الرابط يجب أن يكون مسارًا داخليًا يبدأ بـ / أو رابط https:// آمنًا.',
          admin: { description: 'يظهر زر «اقرأ المزيد». مثال: ‎/article/12 أو https://example.com' },
        },
      ],
    },
    {
      name: 'published',
      type: 'checkbox',
      label: 'إظهار القصة في الموقع',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'أوقفه لإخفاء القصة دون حذفها. عند تشغيله من جديد تعود كقصة جديدة.',
      },
    },
    {
      name: 'homeDuration',
      type: 'select',
      label: 'مدة الظهور في الصفحة الرئيسية',
      required: true,
      defaultValue: '24h',
      options: Object.entries(HOME_DURATIONS).map(([value, { label }]) => ({ value, label })),
      admin: {
        position: 'sidebar',
        isClearable: false,
        description: 'بعدها تبقى القصة في صفحة القصص فقط.',
      },
    },
    {
      name: 'cover',
      type: 'upload',
      relationTo: 'media',
      label: 'صورة الدائرة (اختياري)',
      admin: { position: 'sidebar', description: 'إن تُركت فارغة تُستخدم أول صورة في القصة.' },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      label: 'الناشر',
      index: true,
      access: { create: adminFieldOnly, update: adminFieldOnly },
      admin: {
        position: 'sidebar',
        condition: (_data, _siblingData, { user }) => isAdminUser(user),
        description: 'يُضبط تلقائيًا على من أضاف القصة.',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: 'وقت النشر',
      access: serverOnly,
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.publishedAt),
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
    {
      name: 'homeUntil',
      type: 'date',
      label: 'تختفي من الرئيسية',
      index: true,
      access: serverOnly,
      admin: { hidden: true },
    },
  ],
}
