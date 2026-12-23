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
    if (typeof req.json !== 'function') throw new Error('missing json parser')
    body = await req.json()
  } catch {
    return json({ error: 'الطلب غير صالح.' }, 400)
  }
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const headline = typeof record.headline === 'string' ? record.headline.trim() : ''
  const url = typeof record.url === 'string' ? record.url.trim() : ''

  if (!headline) return json({ error: 'اكتب نص الخبر العاجل أولًا.' }, 400)
  if (headline.length > QUICK_NEWS_HEADLINE_MAX_LENGTH) {
    return json(
      { error: `نص الخبر أطول من ${QUICK_NEWS_HEADLINE_MAX_LENGTH} حرفًا.` },
      400,
    )
  }
  if (url && (url.length > QUICK_NEWS_URL_MAX_LENGTH || !isSafeNavUrl(url))) {
    return json(
      { error: 'الرابط يجب أن يكون مسارًا داخليًا يبدأ بـ / أو رابط https:// آمنًا.' },
      400,
    )
  }

  try {
    const current = await req.payload.findGlobal({
      slug: 'breaking-news',
      depth: 0,
      overrideAccess: true,
      req,
    })
    const existing = Array.isArray(current?.items)
      ? (current.items as Array<Record<string, unknown>>)
      : []
    const newItem: Record<string, unknown> = {
      headline,
      addedAt: new Date().toISOString(),
    }
    if (url) newItem.url = url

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
