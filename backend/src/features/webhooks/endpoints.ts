import type { PayloadHandler, PayloadRequest } from 'payload'

import { isAdminUser } from '../../access'
import { readWebhook, sendTestWebhook } from './deliver'
import { generateWebhookSecret } from './lib/signature'
import { queueDelivery } from './queue'

type AnyRecord = Record<string, unknown>

type LoosePayload = {
  findByID: (args: AnyRecord) => Promise<AnyRecord | null>
  update: (args: AnyRecord) => Promise<AnyRecord>
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

const notFound = () => json({ error: 'هذا السجل لم يعد موجودًا.' }, 404)

/** Every action here is admin-only and works on the record in the path. */
function adminAction(
  run: (req: PayloadRequest, id: string) => Promise<Response>,
): PayloadHandler {
  return async (req) => {
    if (!isAdminUser(req.user)) return json({ error: 'هذا الإجراء للمسؤول فقط.' }, 403)
    const id = String(req.routeParams?.id ?? '')
    if (!/^\d+$/.test(id)) return notFound()
    try {
      return await run(req, id)
    } catch (error) {
      console.error('[webhooks] admin action failed.', error)
      return json({ error: 'تعذّر تنفيذ الطلب الآن. حاول مرة أخرى.' }, 500)
    }
  }
}

/** POST /api/webhooks/:id/reveal-secret */
export const revealSecret = adminAction(async (req, id) => {
  const webhook = await readWebhook(req.payload, id)
  if (!webhook) return notFound()
  if (!webhook.secret) return json({ error: 'المفتاح غير صالح. أنشئ مفتاحًا جديدًا.' }, 409)
  return json({ secret: webhook.secret })
})

/** POST /api/webhooks/:id/rotate-secret — the old key stops working at once. */
export const rotateSecret = adminAction(async (req, id) => {
  if (!(await readWebhook(req.payload, id))) return notFound()
  const secret = generateWebhookSecret()
  await (req.payload as unknown as LoosePayload).update({
    collection: 'webhooks',
    id,
    data: { secret: req.payload.encrypt(secret) },
    depth: 0,
  })
  return json({ secret })
})

/** POST /api/webhooks/:id/test — send a sample event and report the answer. */
export const testWebhook = adminAction(async (req, id) => {
  const result = await sendTestWebhook(req.payload, id)
  return result ? json(result) : notFound()
})

/** POST /api/webhook-deliveries/:id/resend */
export const resendDelivery = adminAction(async (req, id) => {
  const payload = req.payload as unknown as LoosePayload
  const target = { collection: 'webhook-deliveries', id, depth: 0 }
  const delivery = await payload.findByID({ ...target, disableErrors: true })
  if (!delivery) return notFound()
  if (delivery.status === 'pending') return json({ error: 'هذا الخبر في انتظار الإرسال أصلًا.' }, 409)
  await payload.update({ ...target, data: { status: 'pending', attempts: 0, error: null } })
  await queueDelivery(req, delivery.id)
  return json({ ok: true })
})
