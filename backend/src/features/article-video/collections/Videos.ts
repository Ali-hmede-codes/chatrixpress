import path from 'node:path'

import type {
  CollectionBeforeDeleteHook,
  CollectionBeforeValidateHook,
  CollectionConfig,
} from 'payload'
import { APIError } from 'payload'

import {
  adminOnly,
  anyone,
  hiddenFromAuthors,
  noone,
  staffOnly,
} from '../../../access'
import { purgeUrls } from '../../../lib/cloudflare'
import { invalidatePublicReads } from '../../../lib/public-cache'
import {
  collectMediaUrls,
  mediaResponseCacheHeaders,
  normalizeMediaUrls,
  resolveMediaStaticDir,
} from '../../../lib/media'
import {
  VIDEO_ALLOWED_MIME_TYPES,
  VIDEO_MAX_UPLOAD_MB,
} from '../../../lib/video'
import { inspectVideoBuffer } from '../../../lib/videoUpload'

const videosStaticDir = path.join(resolveMediaStaticDir(), 'videos')

/** Validate the real bytes before Payload stores an uploaded video. */
const validateUploadedVideo: CollectionBeforeValidateHook = async ({ data, req }) => {
  const file = (req as {
    file?: { data?: Buffer; size?: number; mimetype?: string; name?: string }
  }).file
  if (!file || !file.data) return data

  const inspection = inspectVideoBuffer(
    file.data,
    typeof file.size === 'number' ? file.size : file.data.length,
  )
  if (!inspection.ok) throw new APIError(inspection.message, 400)
  // The browser-provided MIME is only a hint; store the detected type instead.
  try {
    file.mimetype = inspection.mimeType
  } catch {
    // A read-only file object still gets the signature check above.
  }
  return data
}

/** Keep uploads one-step: an empty title falls back to the filename. */
const defaultVideoTitle: CollectionBeforeValidateHook = ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const incoming = typeof data.title === 'string' ? data.title.trim() : ''
  if (incoming) {
    data.title = incoming
    return data
  }
  const originalTitle =
    originalDoc && typeof (originalDoc as { title?: unknown }).title === 'string'
      ? String((originalDoc as { title?: string }).title).trim()
      : ''
  if (operation === 'update' && originalTitle) {
    data.title = originalTitle
    return data
  }
  const file = (req as { file?: { name?: string } }).file
  const source =
    (typeof file?.name === 'string' && file.name) ||
    (typeof data.filename === 'string' ? data.filename : '')
  const base = source
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  data.title = (base || 'فيديو').slice(0, 160)
  return data
}

/** A video used by an article hero or a story cannot be deleted until it is detached. */
const guardVideoDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const references = await req.payload.count({
    collection: 'articles',
    where: { videoFile: { equals: id } },
    overrideAccess: true,
    req,
  })
  if (references.totalDocs > 0) {
    throw new APIError(
      `لا يمكن حذف هذا الفيديو لأنه مستخدم في ${references.totalDocs} مقال. أزله من المقالات أولًا.`,
      400,
    )
  }
  const stories = await req.payload.count({
    collection: 'stories' as 'pages',
    where: { 'slides.video': { equals: id } },
    overrideAccess: true,
    req,
  })
  if (stories.totalDocs > 0) {
    throw new APIError(
      `لا يمكن حذف هذا الفيديو لأنه مستخدم في ${stories.totalDocs} قصة. أزله من القصص أولًا.`,
      400,
    )
  }
}

export const Videos: CollectionConfig = {
  slug: 'videos',
  labels: {
    singular: 'فيديو',
    plural: 'الفيديوهات',
  },
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    useAsTitle: 'title',
    defaultColumns: ['title', 'filename', 'mimeType', 'filesize', 'updatedAt'],
    listSearchableFields: ['title', 'filename'],
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/VideoGallery',
          exportName: 'VideoGallery',
        },
      ],
    },
    group: 'المحتوى',
    description:
      `فيديوهات المقالات المرفوعة محليًا (MP4 أو WebM أو Ogg حتى ${VIDEO_MAX_UPLOAD_MB} ميغابايت). لا يوجد تحويل أو ضغط تلقائي؛ ارفع الصيغة الجاهزة للنشر. يظهر الفيديو داخل المقال كبديل عن صورة الغلاف، ويمكن إدراجه أيضًا داخل النص.`,
  },
  access: {
    read: anyone,
    create: staffOnly,
    update: adminOnly,
    delete: adminOnly,
    readVersions: noone,
  },
  upload: {
    staticDir: videosStaticDir,
    mimeTypes: [...VIDEO_ALLOWED_MIME_TYPES],
    focalPoint: false,
    crop: false,
    pasteURL: false,
    modifyResponseHeaders: ({ headers }) => mediaResponseCacheHeaders(headers),
  },
  hooks: {
    beforeValidate: [validateUploadedVideo, defaultVideoTitle],
    afterRead: [
      ({ doc }) => normalizeMediaUrls(doc as Record<string, unknown>),
    ],
    beforeDelete: [guardVideoDelete],
    afterChange: [
      async ({ doc, previousDoc, operation }) => {
        if (operation !== 'update') return doc
        // The title is part of cached public articles.
        invalidatePublicReads()
        const previous = collectMediaUrls(previousDoc as Record<string, unknown>)
        const current = collectMediaUrls(doc as Record<string, unknown>)
        if (previous.length + current.length === 0) return doc
        if (JSON.stringify(previous) !== JSON.stringify(current)) {
          await purgeUrls([...previous, ...current])
        }
        return doc
      },
    ],
    afterDelete: [
      async ({ doc }) => {
        const urls = collectMediaUrls(doc as Record<string, unknown>)
        if (urls.length > 0) await purgeUrls(urls)
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'عنوان الفيديو',
      maxLength: 160,
      admin: {
        description:
          'اختياري: يُملأ تلقائيًا من اسم الملف عند الرفع. يظهر عنوانًا للمشغّل إذا لم تحدد عنوانًا للفيديو في المقال.',
      },
    },
  ],
}
