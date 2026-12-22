import { APIError } from 'payload'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  CollectionBeforeValidateHook,
} from 'payload'

import { isAdminUser } from '../../../access'
import { slugifyArabic } from '../../../lib/arabic'
import { purgeEverything } from '../../../lib/cloudflare'
import { findAvailableSlug, validateManualSlug } from '../../../lib/slugs'
import { resyncSearchForTag } from '../../search/lib/resync'
import {
  isReservedTagSlug,
  processTagAliases,
  validateTagTitle,
  type TagAliasProcessing,
} from '../lib/key'

type TagPayload = {
  count: (args: Record<string, unknown>) => Promise<{ totalDocs: number }>
  find: (args: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>>; totalDocs: number }>
}

function asTagPayload(req: { payload: unknown }): TagPayload {
  return req.payload as unknown as TagPayload
}

async function slugTaken(
  payload: TagPayload,
  slug: string,
  excludeId?: string | number,
  req?: unknown,
): Promise<boolean> {
  const where: Record<string, unknown> =
    excludeId === undefined
      ? { slug: { equals: slug } }
      : { and: [{ slug: { equals: slug } }, { id: { not_equals: excludeId } }] }
  const res = await payload.find({
    collection: 'tags',
    where,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  return res.totalDocs > 0
}

/**
 * Cleanup + server-set key/slug/aliases (docs/20 section 2.3). Runs on create
 * and update; ignores client-sent `key`; authors never control slug.
 */
export const validateTag: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const payload = asTagPayload(req)
  const original = originalDoc as Record<string, unknown> | undefined
  const admin = isAdminUser(req.user)
  const existingId = original?.id as string | number | undefined

  const titleInput = data.title !== undefined ? data.title : original?.title
  const titleCheck = validateTagTitle(titleInput)
  if (titleCheck.error) throw new APIError(titleCheck.error, 400)
  data.title = titleCheck.value
  data.key = titleCheck.key

  // --- slug ---
  const incomingSlug = typeof data.slug === 'string' ? data.slug.trim() : ''
  const originalSlug = typeof original?.slug === 'string' ? original.slug : ''

  if (operation === 'create') {
    if (admin && incomingSlug) {
      const check = validateManualSlug(incomingSlug, {
        reserved: ['page'],
        label: 'رابط الوسم',
      })
      if (!check.ok) throw new APIError(check.error, 400)
      if (await slugTaken(payload, check.slug, undefined, req)) {
        throw new APIError('يوجد وسم آخر يستخدم الرابط المختصر نفسه. اختر رابطًا مختلفًا.', 400)
      }
      data.slug = check.slug
    } else {
      // Authors (and admins leaving it empty) get an auto Arabic slug with -2, -3 suffix on collision.
      const base = slugifyArabic(titleCheck.value, 'tag')
      data.slug = await findAvailableSlug(base, (candidate) =>
        slugTaken(payload, candidate, undefined, req),
      )
    }
  } else {
    // Update: only an admin may change an existing slug; title changes never rewrite it.
    if (data.slug !== undefined && incomingSlug !== originalSlug) {
      if (!admin) throw new APIError('لا تملك صلاحية تعديل رابط الوسم.', 403)
      const check = validateManualSlug(incomingSlug, {
        reserved: ['page'],
        label: 'رابط الوسم',
      })
      if (!check.ok) throw new APIError(check.error, 400)
      if (await slugTaken(payload, check.slug, existingId, req)) {
        throw new APIError('يوجد وسم آخر يستخدم الرابط المختصر نفسه. اختر رابطًا مختلفًا.', 400)
      }
      data.slug = check.slug
    } else {
      data.slug = originalSlug
    }
  }

  if (isReservedTagSlug(String(data.slug ?? ''))) {
    throw new APIError('رابط الوسم محجوز ولا يمكن استخدامه: page', 400)
  }

  // --- aliases ---
  const aliasesInput = data.aliases !== undefined ? data.aliases : original?.aliases ?? []
  const aliasResult: TagAliasProcessing = processTagAliases(aliasesInput, titleCheck.key)
  if (aliasResult.error) throw new APIError(aliasResult.error, 400)
  data.aliases = aliasResult.aliases

  // --- duplicate key (final guard is the unique index) ---
  const keyWhere: Record<string, unknown> =
    existingId === undefined
      ? { key: { equals: titleCheck.key } }
      : { and: [{ key: { equals: titleCheck.key } }, { id: { not_equals: existingId } }] }
  const duplicate = await payload.find({
    collection: 'tags',
    where: keyWhere,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  if (duplicate.totalDocs > 0) {
    throw new APIError(
      `يوجد وسم آخر بالاسم نفسه بعد توحيد رسم الحروف (${titleCheck.value}). اختر الوسم الموجود بدل إنشاء نسخة مكررة.`,
      400,
    )
  }

  return data
}

/**
 * Defense in depth in beforeChange: recompute key from the final title and
 * never accept a client-supplied key. Unique index remains the race-safe guard.
 */
export const enforceTagKey: CollectionBeforeChangeHook = async ({ data, operation, originalDoc }) => {
  if (!data) return data
  const original = originalDoc as Record<string, unknown> | undefined
  const title = data.title !== undefined ? data.title : original?.title
  const check = validateTagTitle(title)
  if (check.error) throw new APIError(check.error, 400)
  if (operation === 'update' && (data.slug === undefined || data.slug === null)) {
    data.slug = original?.slug
  }
  data.title = check.value
  data.key = check.key
  return data
}

/** Block deleting a tag that any article (draft or published) still references. */
export const guardTagDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const payload = asTagPayload(req)
  const references = await payload.count({
    collection: 'articles',
    where: { tags: { in: [id] } },
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  if (references.totalDocs > 0) {
    throw new APIError(
      `لا يمكن حذف وسم مستخدم في ${references.totalDocs} مقال. أزله من المقالات أولاً.`,
      400,
    )
  }
}

/**
 * Tag metadata update: purge everything (covers article chips, tag hubs, home,
 * sitemaps) and resync affected search docs. Errors are logged, never thrown.
 */
export const purgeTagAfterChange: CollectionAfterChangeHook = async ({
  doc,
  operation,
  req,
}) => {
  if (operation === 'update') {
    try {
      await purgeEverything()
    } catch (error) {
      console.error('[tags] purgeEverything failed after tag update.', error)
    }
    try {
      await resyncSearchForTag(req.payload, doc.id)
    } catch (error) {
      console.error('[tags] Search resync failed after tag update. Run admin reindex.', error)
    }
  }
  return doc
}

export const purgeTagAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  try {
    await purgeEverything()
  } catch (error) {
    console.error('[tags] purgeEverything failed after tag delete.', error)
  }
  return doc
}
