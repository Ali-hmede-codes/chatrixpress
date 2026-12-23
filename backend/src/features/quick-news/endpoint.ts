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

function readItemInput(body: unknown):
  | { ok: true; headline: string; url: string }
  | { ok: false; error: string } {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const headline = typeof record.headline === 'string' ? record.headline.trim() : ''
  const url = typeof record.url === 'string' ? record.url.trim() : ''
  if (!headline) return { ok: false, error: 'اكتب نص الخبر العاجل أولًا.' }
  if (headline.length > QUICK_NEWS_HEADLINE_MAX_LENGTH) {
    return { ok: false, error: `نص الخبر أطول من ${QUICK_NEWS_HEADLINE_MAX_LENGTH} حرفًا.` }
  }
  if (url && (url.length > QUICK_NEWS_URL_MAX_LENGTH || !isSafeNavUrl(url))) {
    return {
      ok: false,
      error: 'الرابط يجب أن يكون مسارًا داخليًا يبدأ بـ / أو رابط https:// آمنًا.',
    }
  }
  return { ok: true, headline, url }
}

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
 * Add one admin-only breaking headline immediately, without the global Save
 * button. The normal breaking-news hooks still stamp, sort, validate and purge.
 */
export const quickAddBreakingNews: PayloadHandler = async (req) => {
  if (getUserRole(req.user) !== 'admin') {
    return json({ error: 'يلزم تسجيل الدخول كمسؤول لإضافة خبر عاجل.' }, 403)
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
    const existing = await readActiveItems(req)
    const newItem: Record<string, unknown> = {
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
    return json({ error: 'تعذّر حفظ الخبر العاجل الآن. حاول مرة أخرى.' }, 500)
  }
}

/** POST /api/breaking-news/quick-update — edit one breaking headline in place. */
export const updateBreakingNewsItem: PayloadHandler = async (req) => {
  if (getUserRole(req.user) !== 'admin') {
    return json({ error: 'يلزم تسجيل الدخول كمسؤول لتعديل خبر عاجل.' }, 403)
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
    const existing = await readActiveItems(req)
    let found = false
    const nextItems = existing.map((item) => {
      if (String(item.id) !== id) return item
      found = true
      return {
        ...item,
        headline: input.headline,
        url: input.url || null,
      }
    })
    if (!found) {
      return json(
        { error: 'لم يعد هذا الخبر العاجل موجودًا. ربما انتهت مدته أو حُذف.' },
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
    return json({ error: 'تعذّر تعديل الخبر العاجل الآن. حاول مرة أخرى.' }, 500)
  }
}

/** POST /api/breaking-news/quick-delete — remove one breaking headline. */
export const deleteBreakingNewsItem: PayloadHandler = async (req) => {
  if (getUserRole(req.user) !== 'admin') {
    return json({ error: 'يلزم تسجيل الدخول كمسؤول لحذف خبر عاجل.' }, 403)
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
        { error: 'لم يعد هذا الخبر العاجل موجودًا. ربما انتهت مدته أو حُذف.' },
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
    return json({ error: 'تعذّر حذف الخبر العاجل الآن. حاول مرة أخرى.' }, 500)
  }
}
