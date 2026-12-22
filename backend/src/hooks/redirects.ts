import { APIError } from 'payload'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeValidateHook,
} from 'payload'

import { purgeUrls } from '../lib/cloudflare'
import {
  isSafeRedirectFrom,
  isSafeRedirectTo,
  normalizeRedirectFrom,
  normalizeRedirectTo,
} from '../lib/redirects'

type AnyRecord = Record<string, unknown>

type LoosePayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[]; totalDocs: number }>
}

function loosePayload(req: { payload: unknown }): LoosePayload {
  return req.payload as unknown as LoosePayload
}

/**
 * Validate redirect rows on create/update (docs/04 section 10.1):
 * - `from` starts with a single `/`, no query/hash/reserved prefixes;
 * - `to` is a site-relative path or an absolute https URL (no `//`, no
 *   javascript:/data:, no embedded credentials);
 * - reject self-redirects, direct 2-row loops, and duplicate `from` rows.
 * Paths are stored in canonical percent-encoded form so lookups are exact.
 */
export const validateRedirect: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const out: AnyRecord = { ...data }
  const original = (originalDoc ?? {}) as AnyRecord

  const fromInput = out.from !== undefined ? out.from : original.from
  const toInput = out.to !== undefined ? out.to : original.to

  if (fromInput !== undefined || operation === 'create') {
    if (typeof fromInput !== 'string' || !fromInput.trim()) {
      throw new APIError('المسار القديم (من) مطلوب.', 400)
    }
    if (!isSafeRedirectFrom(fromInput)) {
      throw new APIError(
        'المسار القديم (من) غير صالح: يجب أن يبدأ بشرطة مائلة واحدة «/» دون استعلام أو مسافات، وألا يبدأ بـ /admin أو /api أو /next أو /_next.',
        400,
      )
    }
    out.from = normalizeRedirectFrom(fromInput)
  }

  if (toInput !== undefined || operation === 'create') {
    if (typeof toInput !== 'string' || !toInput.trim()) {
      throw new APIError('الوجهة (إلى) مطلوبة.', 400)
    }
    if (!isSafeRedirectTo(toInput)) {
      throw new APIError(
        'الوجهة (إلى) غير صالحة: يجب أن تكون مسارًا داخليًا يبدأ بـ «/» أو رابطًا كاملًا يبدأ بـ https:// دون بيانات دخول.',
        400,
      )
    }
    out.to = normalizeRedirectTo(toInput)
  }

  const effectiveFrom = typeof out.from === 'string' ? out.from : original.from
  const effectiveTo = typeof out.to === 'string' ? out.to : original.to

  if (typeof effectiveFrom === 'string' && typeof effectiveTo === 'string') {
    if (effectiveFrom === effectiveTo) {
      throw new APIError('لا يمكن أن يشير التحويل إلى نفس المسار (تحويل ذاتي).', 400)
    }
  }

  const selfId = original.id
  if (typeof effectiveFrom === 'string') {
    const payload = loosePayload(req)
    const duplicates = await payload.find({
      collection: 'redirects',
      where: { from: { equals: effectiveFrom } },
      limit: 5,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const conflict = duplicates.docs.find(
      (doc) => !(selfId !== undefined && String(doc.id) === String(selfId)),
    )
    if (conflict) {
      throw new APIError(`يوجد تحويل مسجل بالفعل للمسار: ${effectiveFrom}`, 400)
    }

    // Direct two-row loop: the target already redirects back to this `from`.
    if (typeof effectiveTo === 'string' && effectiveTo.startsWith('/')) {
      const reverse = await payload.find({
        collection: 'redirects',
        where: { from: { equals: effectiveTo } },
        limit: 5,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
      for (const doc of reverse.docs) {
        if (selfId !== undefined && String(doc.id) === String(selfId)) continue
        if (doc.to === effectiveFrom) {
          throw new APIError(
            'سلسلة التحويلات تُنشئ حلقة مغلقة بين مسارين. عدّل الوجهة لتجنب التكرار.',
            400,
          )
        }
      }
    }
  }

  return out
}

async function purgeRedirectFroms(req: { payload: unknown }, values: unknown[]): Promise<void> {
  try {
    const targets = values.filter(
      (value): value is string => typeof value === 'string' && value.startsWith('/'),
    )
    if (targets.length === 0) return
    const result = await purgeUrls(targets)
    if (!result.ok) console.error('[redirects] purge failed; edge TTL fallback applies.')
  } catch (error) {
    console.error('[redirects] purge handling failed; edge TTL fallback applies.', error)
  }
}

export const purgeRedirectAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
}) => {
  const current = (doc ?? {}) as AnyRecord
  const previous = (previousDoc ?? {}) as AnyRecord
  await purgeRedirectFroms(req, [current.from, previous.from])
  return doc
}

export const purgeRedirectAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const deleted = (doc ?? {}) as AnyRecord
  await purgeRedirectFroms(req, [deleted.from])
  return doc
}
