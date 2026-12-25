import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors, noone, staffOnly } from '../access'
import { purgeUrls } from '../lib/cloudflare'
import { invalidatePublicReads } from '../lib/public-cache'
import {
  collectMediaUrls,
  inspectImageBuffer,
  MEDIA_ALLOWED_MIME_TYPES,
  MEDIA_MAX_UPLOAD_BYTES,
  mediaResponseCacheHeaders,
  normalizeMediaUrls,
  resolveMediaStaticDir,
} from '../lib/media'

const mediaStaticDir = resolveMediaStaticDir()

/** Validate the actual upload bytes with sharp before Payload stores anything. */
const validateUploadedImage: CollectionBeforeValidateHook = async ({ operation, req }) => {
  if (operation !== 'create') return
  const file = (req as { file?: { data?: Buffer; size?: number; mimetype?: string } }).file
  if (!file || !file.data) return

  const inspection = await inspectImageBuffer(
    file.data,
    typeof file.size === 'number' ? file.size : file.data.length,
  )
  if (!inspection.ok) {
    throw new APIError(inspection.message, 400)
  }
}

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: 'ملف وسائط',
    plural: 'الوسائط',
  },
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'alt', 'updatedAt'],
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/MediaGallery',
          exportName: 'MediaGallery',
        },
      ],
    },
    group: 'المحتوى',
    description:
      'الصور المرفوعة محليًا. لتغيير صورة منشورة، ارفع صورة جديدة واستبدل المرجع بدل استبدال الملف نفسه.',
  },
  access: {
    read: anyone,
    create: staffOnly,
    update: adminOnly,
    delete: adminOnly,
    readVersions: noone,
  },
  upload: {
    staticDir: mediaStaticDir,
    mimeTypes: [...MEDIA_ALLOWED_MIME_TYPES],
    focalPoint: true,
    crop: true,
    pasteURL: false,
    adminThumbnail: 'thumbnail',
    // Payload 3.97 UploadConfig has no `limits` option; the 10 MB cap is
    // enforced on the real bytes in `validateUploadedImage` (hooks/media).
    imageSizes: [
      { name: 'thumbnail', width: 300 },
      { name: 'square', width: 500, height: 500, crop: 'center' },
      { name: 'small', width: 600 },
      { name: 'medium', width: 900 },
      { name: 'large', width: 1400 },
      { name: 'xlarge', width: 1920 },
      { name: 'og', width: 1200, height: 630, crop: 'center' },
    ],
    modifyResponseHeaders: ({ headers }) => mediaResponseCacheHeaders(headers),
  },
  hooks: {
    beforeValidate: [validateUploadedImage],
    afterRead: [
      ({ doc }) => {
        return normalizeMediaUrls(doc as Record<string, unknown>)
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation }) => {
        // Replacing a file's contents or metadata that changes URLs purges old + new file URLs.
        if (operation !== 'update') return doc
        // Alt text, caption and credit are part of cached public documents.
        invalidatePublicReads()
        const previous = collectMediaUrls(previousDoc as Record<string, unknown>)
        const current = collectMediaUrls(doc as Record<string, unknown>)
        const changed = [...previous, ...current]
        if (changed.length > 0 && JSON.stringify(previous) !== JSON.stringify(current)) {
          await purgeUrls(changed)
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
      name: 'alt',
      type: 'text',
      label: 'النص البديل (alt)',
      required: true,
      maxLength: 200,
      admin: {
        description: 'وصف عربي موجز للصورة لأجل الوصول ومحركات البحث. مطلوب.',
      },
    },
    {
      name: 'caption',
      type: 'text',
      label: 'التعليق',
      maxLength: 300,
    },
    {
      name: 'credit',
      type: 'text',
      label: 'حقوق الصورة / المصدر',
      maxLength: 160,
    },
  ],
}
