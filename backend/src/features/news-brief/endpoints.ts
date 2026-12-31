import type { PayloadHandler, PayloadRequest } from 'payload'

import { isAdminUser } from '../../access'
import { purgeUrls } from '../../lib/cloudflare'
import { resolveTimeZone } from '../../lib/format'
import { latestBrief, loadBriefSettings, loosePayload, runNewsBrief } from './build'
import { readBriefItems, type BriefItem } from './lib/brief'
import { nextBriefAt } from './lib/schedule'

/** What the admin panel shows. */
export type BriefStatus = {
  enabled: boolean
  timeZone: string
  nextAt: string | null
  /** Set when the last automatic check found nothing new. */
  emptyCheckAt: string | null
  current: { id: string; createdAt: string; items: BriefItem[] } | null
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

async function briefStatus(req: PayloadRequest): Promise<BriefStatus> {
  const [settings, last, current] = await Promise.all([
    loadBriefSettings(req),
    latestBrief(req),
    latestBrief(req, { withItems: true }),
  ])
  const timeZone = resolveTimeZone()
  return {
    enabled: settings.enabled,
    timeZone,
    nextAt: settings.enabled
      ? nextBriefAt(new Date(), settings.intervalHours, timeZone).toISOString()
      : null,
    emptyCheckAt: last && last.id !== current?.id ? String(last.createdAt) : null,
    current: current
      ? {
          id: String(current.id),
          createdAt: String(current.createdAt),
          items: readBriefItems(current.items),
        }
      : null,
  }
}

function adminAction(run: (req: PayloadRequest) => Promise<Response>): PayloadHandler {
  return async (req) => {
    if (!isAdminUser(req.user)) return json({ error: 'هذا الإجراء للمسؤول فقط.' }, 403)
    try {
      return await run(req)
    } catch (error) {
      console.error('[news-brief] admin action failed.', error)
      return json({ error: 'تعذّر تنفيذ الطلب الآن. حاول مرة أخرى.' }, 500)
    }
  }
}

/** GET /api/globals/news-brief/status */
export const getBriefStatus = adminAction(async (req) => json(await briefStatus(req)))

/** POST /api/globals/news-brief/refresh — build from the news since the last brief. */
export const refreshBrief = adminAction(async (req) => {
  const result = await runNewsBrief(req, 'manual')
  if (result.status === 'off') {
    return json({ error: 'الموجز متوقف. فعّله واحفظ الإعدادات أولًا.' }, 409)
  }
  return json({ result, status: await briefStatus(req) })
})

/**
 * POST /api/globals/news-brief/remove-item — take a wrong headline out of a
 * brief. Its id stays in `sourceIds`, so the next brief does not add it again.
 */
export const removeBriefItem = adminAction(async (req) => {
  const body = ((await req.json?.().catch(() => null)) ?? {}) as { briefId?: unknown; itemId?: unknown }
  const id = String(body.briefId ?? '')
  const target = { collection: 'news-briefs', id, depth: 0, req }
  const brief = /^\d+$/.test(id)
    ? await loosePayload(req).findByID({ ...target, disableErrors: true })
    : null
  const items = readBriefItems(brief?.items)
  const left = items.filter((item) => item.id !== String(body.itemId ?? ''))
  if (left.length === items.length) return json({ error: 'لم يعد هذا الخبر في الموجز.' }, 404)
  await loosePayload(req).update({ ...target, data: { items: left, count: left.length } })
  await purgeUrls(['/'])
  return json({ status: await briefStatus(req) })
})
