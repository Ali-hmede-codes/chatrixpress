import type { PayloadHandler } from 'payload'

import { getUserRole } from '../../access'
import { isSafeNavUrl } from '../../lib/validation'
import {
  QUICK_NEWS_HEADLINE_MAX_LENGTH,
  QUICK_NEWS_URL_MAX_LENGTH,
} from './lib'

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

/** Optional keys. Leaving one out keeps the saved value; null removes the file. */
type ItemOptions = {
  breaking?: boolean
  image?: number | null
  video?: number | null
}

/** Database id of an uploaded file; undefined when the value is not an id. */
function readFileId(value: unknown): number | null | undefined {
  if (value === null) return null
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined
}

function readItemOptions(
  record: Record<string, unknown>,
): { ok: true; options: ItemOptions } | { ok: false; error: string } {
  const options: ItemOptions = {}
  if (record.breaking !== undefined) {
    if (typeof record.breaking !== 'boolean') {
      return { ok: false, error: 'حدّد إن كان الخبر عاجلًا أم عاديًا.' }
    }
    options.breaking = record.breaking
  }
  for (const key of ['image', 'video'] as const) {
    if (record[key] === undefined) continue
    const id = readFileId(record[key])
    if (id === undefined) return { ok: false, error: 'ملف الصورة أو الفيديو غير صالح.' }
    options[key] = id
  }
  if (options.image && options.video) {
    return { ok: false, error: 'أضف صورة أو فيديو، وليس الاثنين معًا.' }
  }
  // One attachment per headline: a new one replaces the other kind.
  if (options.image) options.video = null
  if (options.video) options.image = null
  return { ok: true, options }
}

function readItemInput(body: unknown):
  | { ok: true; headline: string; url: string; options: ItemOptions }
  | { ok: false; error: string } {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const headline = typeof record.headline === 'string' ? record.headline.trim() : ''
  const url = typeof record.url === 'string' ? record.url.trim() : ''
  if (!headline) return { ok: false, error: 'اكتب نص الخبر أولًا.' }
  if (headline.length > QUICK_NEWS_HEADLINE_MAX_LENGTH) {
    return { ok: false, error: `نص الخبر أطول من ${QUICK_NEWS_HEADLINE_MAX_LENGTH} حرفًا.` }
  }
  if (url && (url.length > QUICK_NEWS_URL_MAX_LENGTH || !isSafeNavUrl(url))) {
    return {
      ok: false,
      error: 'الرابط يجب أن يكون مسارًا داخليًا يبدأ بـ / أو رابط https:// آمنًا.',
    }
  }
  const options = readItemOptions(record)
  return options.ok ? { ok: true, headline, url, options: options.options } : options
}

/** False when the chosen image or video was deleted or never existed. */
async function attachmentExists(
  req: Parameters<PayloadHandler>[0],
  { image, video }: ItemOptions,
): Promise<boolean> {
  const id = image ?? video
  if (!id) return true
  const file = await req.payload.findByID({
    collection: (image ? 'media' : 'videos') as 'media',
    id,
    depth: 0,
    disableErrors: true,
    overrideAccess: true,
    req,
  })
  return Boolean(file)
}

const missingAttachment = () =>
  json({ error: 'لم يعد ملف الصورة أو الفيديو موجودًا. ارفعه مرة أخرى.' }, 400)

async function readJson(req: Parameters<PayloadHandler>[0]): Promise<unknown> {
  if (typeof req.json !== 'function') throw new Error('missing json parser')
  return req.json()
}

function itemIdInput(body: unknown): string | null {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const id = record.id
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}

async function readActiveItems(req: Parameters<PayloadHandler>[0]): Promise<Array<Record<string, unknown>>> {
  const current = await req.payload.findGlobal({
    slug: 'breaking-news',
    depth: 0,
    overrideAccess: true,
    req,
  })
  return Array.isArray(current?.items)
    ? (current.items as Array<Record<string, unknown>>)
    : []
}

/**
 * POST /api/breaking-news/quick-add
 * Add one headline immediately, without the global Save button. Staff only.
 * Body: `headline`, and optionally `url`, `breaking` (default true) and the id
 * of an uploaded `image` or `video`. The normal breaking-news hooks still stamp, sort, validate and purge.
 */
export const quickAddBreakingNews: PayloadHandler = async (req) => {
  if (!getUserRole(req.user)) {
    return json({ error: 'يلزم تسجيل الدخول لإضافة خبر.' }, 403)
  }

  let body: unknown
  try {
    body = await readJson(req)
  } catch {
    return json({ error: 'الطلب غير صالح.' }, 400)
  }
  const input = readItemInput(body)
  if (!input.ok) return json({ error: input.error }, 400)

  try {
    if (!(await attachmentExists(req, input.options))) return missingAttachment()
    const existing = await readActiveItems(req)
    const newItem: Record<string, unknown> = {
      breaking: true,
      ...input.options,
      headline: input.headline,
      addedAt: new Date().toISOString(),
    }
    if (input.url) newItem.url = input.url

    await req.payload.updateGlobal({
      slug: 'breaking-news',
      data: { items: [newItem, ...existing] } as never,
      depth: 0,
      overrideAccess: true,
      req,
    })
    return json({ ok: true }, 201)
  } catch (error) {
    console.error('[quick-news] quick-add failed.', error)
    return json({ error: 'تعذّر حفظ الخبر الآن. حاول مرة أخرى.' }, 500)
  }
}

/** POST /api/breaking-news/quick-update — edit one breaking headline in place. */
export const updateBreakingNewsItem: PayloadHandler = async (req) => {
  if (!getUserRole(req.user)) {
    return json({ error: 'يلزم تسجيل الدخول لتعديل خبر.' }, 403)
  }

  let body: unknown
  try {
    body = await readJson(req)
  } catch {
    return json({ error: 'الطلب غير صالح.' }, 400)
  }
  const id = itemIdInput(body)
  if (!id) return json({ error: 'معرّف الخبر غير صالح.' }, 400)
  const input = readItemInput(body)
  if (!input.ok) return json({ error: input.error }, 400)

  try {
    if (!(await attachmentExists(req, input.options))) return missingAttachment()
    const existing = await readActiveItems(req)
    let found = false
    const nextItems = existing.map((item) => {
      if (String(item.id) !== id) return item
      found = true
      return {
        ...item,
        ...input.options,
        headline: input.headline,
        url: input.url || null,
      }
    })
    if (!found) {
      return json(
        { error: 'لم يعد هذا الخبر موجودًا. ربما انتهت مدته أو حُذف.' },
        404,
      )
    }
    await req.payload.updateGlobal({
      slug: 'breaking-news',
      data: { items: nextItems } as never,
      depth: 0,
      overrideAccess: true,
      req,
    })
    return json({ ok: true })
  } catch (error) {
    console.error('[quick-news] quick-update failed.', error)
    return json({ error: 'تعذّر تعديل الخبر الآن. حاول مرة أخرى.' }, 500)
  }
}

/** POST /api/breaking-news/quick-delete — remove one breaking headline. */
export const deleteBreakingNewsItem: PayloadHandler = async (req) => {
  if (!getUserRole(req.user)) {
    return json({ error: 'يلزم تسجيل الدخول لحذف خبر.' }, 403)
  }

  let body: unknown
  try {
    body = await readJson(req)
  } catch {
    return json({ error: 'الطلب غير صالح.' }, 400)
  }
  const id = itemIdInput(body)
  if (!id) return json({ error: 'معرّف الخبر غير صالح.' }, 400)

  try {
    const existing = await readActiveItems(req)
    const nextItems = existing.filter((item) => String(item.id) !== id)
    if (nextItems.length === existing.length) {
      return json(
        { error: 'لم يعد هذا الخبر موجودًا. ربما انتهت مدته أو حُذف.' },
        404,
      )
    }
    await req.payload.updateGlobal({
      slug: 'breaking-news',
      data: { items: nextItems } as never,
      depth: 0,
      overrideAccess: true,
      req,
    })
    return json({ ok: true })
  } catch (error) {
    console.error('[quick-news] quick-delete failed.', error)
    return json({ error: 'تعذّر حذف الخبر الآن. حاول مرة أخرى.' }, 500)
  }
}
