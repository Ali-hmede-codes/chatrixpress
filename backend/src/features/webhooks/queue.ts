import type { PayloadRequest } from 'payload'

import type { WebhookEventType } from './lib/events'

export const WEBHOOK_QUEUE = 'webhooks'
export const WEBHOOK_TASK = 'deliverWebhook'

type AnyRecord = Record<string, unknown>

type LoosePayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[] }>
  create: (args: AnyRecord) => Promise<AnyRecord>
  update: (args: AnyRecord) => Promise<AnyRecord>
  jobs: { queue: (args: AnyRecord) => Promise<unknown> }
}

/** Ask the job runner to send one delivery, now or at `runAt`. */
export async function queueDelivery(
  req: PayloadRequest,
  deliveryId: unknown,
  runAt?: Date,
): Promise<void> {
  const payload = req.payload as unknown as LoosePayload
  await payload.jobs.queue({
    task: WEBHOOK_TASK,
    queue: WEBHOOK_QUEUE,
    input: { deliveryId },
    ...(runAt && runAt.getTime() > Date.now() ? { waitUntil: runAt } : {}),
    req,
  })
}

const SWITCH_FOR_EVENT: Record<WebhookEventType, string> = {
  'article.published': 'sendArticles',
  'breaking_news.created': 'sendBreakingNews',
  'news_brief.created': 'sendNewsBrief',
}

/**
 * Record one delivery per interested webhook and queue it. Everything is
 * written with `req`, so it belongs to the same transaction as the editor's
 * save: a rolled-back save sends nothing, and a committed one is never lost.
 * Returns how many deliveries were queued.
 */
export async function announce(args: {
  req: PayloadRequest
  event: WebhookEventType
  sourceId: string
  title: string
  runAt?: Date
}): Promise<number> {
  const { req, event, sourceId, title, runAt } = args
  const payload = req.payload as unknown as LoosePayload
  const webhooks = await payload.find({
    collection: 'webhooks',
    where: { and: [{ enabled: { equals: true } }, { [SWITCH_FOR_EVENT[event]]: { equals: true } }] },
    pagination: false,
    depth: 0,
    req,
  })
  if (webhooks.docs.length === 0) return 0

  const earlier = await payload.find({
    collection: 'webhook-deliveries',
    where: { and: [{ event: { equals: event } }, { sourceId: { equals: sourceId } }] },
    pagination: false,
    depth: 0,
    req,
  })

  let queued = 0
  for (const webhook of webhooks.docs) {
    const existing = earlier.docs.find((doc) => String(doc.webhook) === String(webhook.id))
    // Unpublishing and publishing again must not send the same story twice.
    if (existing?.status === 'success') continue
    const data = { title, status: 'pending', attempts: 0, error: null, responseStatus: null }
    const delivery = existing
      ? await payload.update({
          collection: 'webhook-deliveries',
          id: existing.id,
          data,
          depth: 0,
          req,
        })
      : await payload.create({
          collection: 'webhook-deliveries',
          data: {
            ...data,
            webhook: webhook.id,
            event,
            sourceId,
            messageId: `msg_${crypto.randomUUID()}`,
          },
          depth: 0,
          req,
        })
    await queueDelivery(req, delivery.id, runAt)
    queued += 1
  }
  return queued
}
