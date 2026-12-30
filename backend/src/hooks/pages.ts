import { APIError } from 'payload'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeValidateHook,
} from 'payload'

import { slugifyArabic } from '../lib/arabic'
import { purgeEverything, purgeUrls } from '../lib/cloudflare'
import {
  findAvailableSlug,
  isReservedSlug,
  RESERVED_PAGE_SLUGS,
  validateManualSlug,
} from '../lib/slugs'
import { articleIdFromSegment, pagePath } from '../lib/urls'

type AnyRecord = Record<string, unknown>

type LoosePayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[]; totalDocs: number }>
  findByID: (args: AnyRecord) => Promise<AnyRecord | null>
}

function loosePayload(req: { payload: unknown }): LoosePayload {
  return req.payload as unknown as LoosePayload
}

function sameInstant(a: unknown, b: unknown): boolean {
  if (!a || !b) return false
  const da = a instanceof Date ? a : new Date(String(a))
  const db = b instanceof Date ? b : new Date(String(b))
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return false
  return da.getTime() === db.getTime()
}

function relationId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const record = value as AnyRecord
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Slug: generate when empty, validate format + reserved list          */
/* ------------------------------------------------------------------ */

export const validatePageSlug: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const original = (originalDoc ?? {}) as AnyRecord
  const hasSlugInput = data.slug !== undefined && data.slug !== null
  const raw = hasSlugInput ? String(data.slug).trim() : ''
  const payload = loosePayload(req)

  if (!raw) {
    // Auto-generate only when creating, or when an editor explicitly clears the slug.
    if (operation === 'create' || hasSlugInput) {
      const title =
        (typeof data.title === 'string' && data.title) ||
        (typeof original.title === 'string' ? original.title : '')
      const base = slugifyArabic(title, 'page')
      const exists = async (candidate: string): Promise<boolean> => {
        if (isReservedSlug(candidate, RESERVED_PAGE_SLUGS)) return true
        if (articleIdFromSegment(candidate)) return true
        const found = await payload.find({
          collection: 'pages',
          where: { slug: { equals: candidate } },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        if (found.totalDocs === 0) return false
        const selfId = original.id
        const hit = found.docs[0]
        return !(selfId !== undefined && hit && String(hit.id) === String(selfId))
      }
      data.slug = await findAvailableSlug(base, exists)
      return data
    }
    return data
  }

  const check = validateManualSlug(raw, {
    reserved: RESERVED_PAGE_SLUGS,
    label: 'رابط الصفحة المختصر (slug)',
  })
  if (!check.ok) {
    throw new APIError(check.error, 400)
  }

  const unchanged = original.id !== undefined && String(original.slug ?? '') === check.slug
  if (!unchanged) {
    if (articleIdFromSegment(check.slug)) {
      throw new APIError(
        'رابط الصفحة لا يمكن أن يكون رقمًا فقط، لأن الأرقام روابط قصيرة للمقالات.',
        400,
      )
    }
    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: check.slug } },
      limit: 1,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const hit = existing.docs[0]
    if (hit && !(original.id !== undefined && String(hit.id) === String(original.id))) {
      throw new APIError(`رابط الصفحة المختصر مستخدم بالفعل: ${check.slug}`, 400)
    }
  }
  data.slug = check.slug
  return data
}

/* ------------------------------------------------------------------ */
/* Layout: form blocks must reference existing forms                   */
/* ------------------------------------------------------------------ */

export const validatePageLayout: CollectionBeforeValidateHook = async ({ data, req }) => {
  if (!data) return data
  const layout = data.layout
  if (!Array.isArray(layout)) return data
  const payload = loosePayload(req)

  for (const block of layout) {
    if (!block || typeof block !== 'object') continue
    const record = block as AnyRecord
    if (record.blockType !== 'form') continue
    const formId = relationId(record.form)
    if (formId === null) continue
    const found = await payload.find({
      collection: 'forms',
      where: { id: { equals: formId } },
      limit: 1,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    if (found.totalDocs === 0) {
      throw new APIError('كتلة النموذج تشير إلى نموذج غير موجود. اختر نموذجًا صالحًا.', 400)
    }
  }
  return data
}

/* ------------------------------------------------------------------ */
/* Cache purge: only when the live published row changes               */
/* ------------------------------------------------------------------ */

/** The footer of every public page links to the published pages. */
async function purgePageLinks(): Promise<void> {
  const result = await purgeEverything()
  if (!result.ok) console.error('[pages] purge failed; edge TTL fallback applies.')
}

async function purgePagePaths(req: { payload: unknown }, slugs: unknown[]): Promise<void> {
  try {
    const targets = new Set<string>(['/', '/sitemap.xml'])
    for (const slug of slugs) {
      if (typeof slug === 'string' && slug.trim()) targets.add(pagePath(slug.trim()))
    }
    const result = await purgeUrls(Array.from(targets))
    if (!result.ok) console.error('[pages] purge failed; edge TTL fallback applies.')
  } catch (error) {
    console.error('[pages] purge handling failed; edge TTL fallback applies.', error)
  }
}

/**
 * The live row is read with the same `req` so it comes from the transaction that
 * is still open: any other connection sees the row as it was before this save
 * and the purge would be skipped. `disableErrors` keeps a missing row from
 * aborting that transaction.
 */
export const purgePageAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  try {
    const saved = (doc ?? null) as AnyRecord | null
    if (!saved?.id) return doc
    const payload = loosePayload(req)
    let live: AnyRecord | null = null
    try {
      live = await payload.findByID({
        collection: 'pages',
        id: saved.id as string | number,
        draft: false,
        depth: 0,
        overrideAccess: true,
        disableErrors: true,
        req: req as never,
      })
    } catch {
      live = null
    }
    if (!live) return doc

    if (operation === 'create') {
      if (live._status === 'published') {
        await purgePageLinks()
      }
      return doc
    }

    // Draft-only save: live row untouched, public output unchanged.
    if (!sameInstant(saved.updatedAt, live.updatedAt)) return doc

    const previous = (previousDoc ?? null) as AnyRecord | null
    const linkChanged = (['title', 'slug', '_status'] as const).some(
      (field) => previous?.[field] !== live[field],
    )
    if (linkChanged) await purgePageLinks()
    else await purgePagePaths(req, [live.slug])
  } catch (error) {
    console.error('[pages] afterChange purge handling failed; edge TTL fallback applies.', error)
  }
  return doc
}

export const purgePageAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  try {
    const deleted = (doc ?? null) as AnyRecord | null
    if (!deleted?.id) return doc
    const payload = loosePayload(req)
    // Deleting a draft version while the live row exists changes no public URL.
    let liveExists = false
    try {
      const live = await payload.findByID({
        collection: 'pages',
        id: deleted.id as string | number,
        draft: false,
        depth: 0,
        overrideAccess: true,
        disableErrors: true,
        req: req as never,
      })
      liveExists = Boolean(live)
    } catch {
      liveExists = false
    }
    if (liveExists) return doc
    if (deleted._status === 'published') {
      await purgePageLinks()
    }
  } catch (error) {
    console.error('[pages] afterDelete purge handling failed; edge TTL fallback applies.', error)
  }
  return doc
}
