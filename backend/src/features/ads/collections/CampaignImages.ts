import path from 'node:path'

import {
  APIError,
  type CollectionBeforeDeleteHook,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../../../access'
import {
  inspectImageBuffer,
  MEDIA_ALLOWED_MIME_TYPES,
  mediaResponseCacheHeaders,
  normalizeMediaUrls,
  resolveMediaStaticDir,
} from '../../../lib/media'
import { purgeAfterAdChange, purgeAfterAdDelete } from '../hooks'

/** Banners are thin: 320×50 is a normal phone ad. */
const MIN_DIMENSION = 50

const validateImage: CollectionBeforeValidateHook = async ({ data, req }) => {
  const file = (req as { file?: { data?: Buffer; size?: number } }).file
  if (!file?.data) return data
  const inspection = await inspectImageBuffer(file.data, file.size, MIN_DIMENSION)
  if (!inspection.ok) throw new APIError(inspection.message, 400)
  return data
}

/** An ad needs its picture; the database would refuse with an unclear error. */
const keepUsedImage: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const { totalDocs } = await req.payload.count({
    collection: 'campaigns',
    where: { image: { equals: id } },
    req,
  })
  if (totalDocs > 0) {
    throw new APIError('هذه الصورة مستخدمة في إعلان. غيّر صورة الإعلان أو احذفه أولًا.', 400)
  }
}

/**
 * Ad pictures, kept apart from the media library: they may be much thinner
 * than article photos, and authors should not find them in the photo picker.
 * Uploaded from inside the ad form.
 */
export const CampaignImages: CollectionConfig = {
  slug: 'campaign-images',
  labels: { singular: 'صورة إعلان', plural: 'صور الإعلانات' },
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعلانات',
    useAsTitle: 'filename',
  },
  access: {
    read: anyone,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  upload: {
    staticDir: path.join(resolveMediaStaticDir(), 'campaigns'),
    mimeTypes: [...MEDIA_ALLOWED_MIME_TYPES],
    focalPoint: false,
    crop: false,
    pasteURL: false,
    modifyResponseHeaders: ({ headers }) => mediaResponseCacheHeaders(headers),
  },
  hooks: {
    beforeValidate: [validateImage],
    beforeDelete: [keepUsedImage],
    afterRead: [({ doc }) => normalizeMediaUrls(doc as Record<string, unknown>)],
    afterChange: [purgeAfterAdChange],
    afterDelete: [purgeAfterAdDelete],
  },
  fields: [],
}
