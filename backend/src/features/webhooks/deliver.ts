import type { Payload, PayloadRequest } from 'payload'

import { adminBrand } from '../../components/admin/brand'
import {
  articleEvent,
  breakingNewsEvent,
  eventBody,
  newsBriefEvent,
  sampleEvent,
  timeOf,
} from './lib/events'
import { sendWebhook, type SendResult } from './lib/send'
import { isWebhookSecret } from './lib/signature'

/** First try plus six retries after 1, 2, 4, 8, 16 and 32 minutes. */
export const WEBHOOK_MAX_ATTEMPTS = 7
export const WEBHOOK_RETRY_DELAY_MS = 60_000
const DELIVERY_LOG_DAYS = 30

type AnyRecord = Record<string, unknown>

type LoosePayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[] }>
  findByID: (args: AnyRecord) => Promise<AnyRecord | null>
  findGlobal: (args: AnyRecord) => Promise<AnyRecord | null>
  update: (args: AnyRecord) => Promise<AnyRecord>
}

const loose = (payload: Payload): LoosePayload => payload as unknown as LoosePayload

/** The only place a stored signing secret is decrypted. */
export async function readWebhook(
  payload: Payload,
  id: unknown,
): Promise<{ doc: AnyRecord; secret: string | null } | null> {
  const doc = await loose(payload).findByID({
    collection: 'webhooks',
    id,
    depth: 0,
    showHiddenFields: true,
    disableErrors: true,
  })
  if (!doc) return null
  let secret: string | null = null
  try {
    const decrypted = payload.decrypt(String(doc.secret ?? ''))
    // PAYLOAD_SECRET changed since the key was stored: decryption yields noise.
    if (isWebhookSecret(decrypted)) secret = decrypted
  } catch {
    secret = null
  }
  return { doc, secret }
}

async function siteName(payload: Payload): Promise<string> {
  const settings = await loose(payload).findGlobal({ slug: 'site-settings', depth: 0 })
  const name = typeof settings?.siteName === 'string' ? settings.siteName.trim() : ''
  return name || adminBrand.name
}

async function send(
  payload: Payload,
  webhook: { doc: AnyRecord; secret: string | null },
  message: Omit<Parameters<typeof eventBody>[0], 'siteName'>,
): Promise<SendResult> {
  if (!webhook.secret) {
    return { ok: false, status: null, error: 'مفتاح التوقيع غير صالح. أنشئ مفتاحًا جديدًا.' }
  }
  return sendWebhook({
    url: String(webhook.doc.url),
    secret: webhook.secret,
    messageId: message.messageId,
    body: eventBody({ ...message, siteName: await siteName(payload) }),
  })
}

export async function sendTestWebhook(payload: Payload, id: unknown): Promise<SendResult | null> {
  const webhook = await readWebhook(payload, id)
  if (!webhook) return null
  return send(payload, webhook, {
    messageId: `msg_${crypto.randomUUID()}`,
    content: sampleEvent(),
    createdAt: new Date().toISOString(),
    test: true,
  })
}

/**
 * Read the story again right before sending, as an anonymous visitor, so a
 * corrected title goes out corrected and nothing unpublished ever leaves.
 */
async function currentContent(
  payload: Payload,
  delivery: AnyRecord,
): Promise<ReturnType<typeof articleEvent> | 'later' | 'gone'> {
  const sourceId = String(delivery.sourceId)
  if (delivery.event === 'breaking_news.created') {
    const doc = await loose(payload).findGlobal({
      slug: 'breaking-news',
      depth: 1,
      overrideAccess: false,
    })
    const items = Array.isArray(doc?.items) ? (doc.items as AnyRecord[]) : []
    const item = items.find((entry) => String(entry.id) === sourceId)
    return item ? breakingNewsEvent(item) : 'gone'
  }

  if (delivery.event === 'news_brief.created') {
    const brief = await loose(payload).findByID({
      collection: 'news-briefs',
      id: sourceId,
      depth: 0,
      overrideAccess: false,
      disableErrors: true,
    })
    return brief ? newsBriefEvent(brief) : 'gone'
  }

  const args = { collection: 'articles', id: sourceId, draft: false, disableErrors: true }
  const article = await loose(payload).findByID({ ...args, depth: 1, overrideAccess: false })
  if (article) return articleEvent(article)
  const hidden = await loose(payload).findByID({ ...args, depth: 0 })
  const isScheduled =
    hidden?._status === 'published' && (timeOf(hidden.publishedAt) ?? 0) > Date.now()
  return isScheduled ? 'later' : 'gone'
}

/** Job handler: one attempt. Throwing makes the job runner try again later. */
export async function deliverWebhook({
  input,
  req,
}: {
  input: unknown
  req: PayloadRequest
}): Promise<{ output: { result: string } }> {
  const { payload } = req
  const id = (input as { deliveryId?: unknown } | undefined)?.deliveryId
  const delivery = await loose(payload).findByID({
    collection: 'webhook-deliveries',
    id,
    depth: 0,
    disableErrors: true,
  })
  if (!delivery || delivery.status !== 'pending') return { output: { result: 'skipped' } }

  const save = (data: AnyRecord) =>
    loose(payload).update({ collection: 'webhook-deliveries', id, data, depth: 0 })
  const cancel = async (error: string) => {
    await save({ status: 'cancelled', error })
    return { output: { result: 'cancelled' } }
  }

  const webhook = await readWebhook(payload, delivery.webhook)
  if (!webhook || webhook.doc.enabled !== true) return cancel('الربط متوقف.')
  const content = await currentContent(payload, delivery)
  // Moving the date queued another job for the new time.
  if (content === 'later') return { output: { result: 'skipped' } }
  if (content === 'gone') return cancel('حُذف الخبر أو أُلغي نشره قبل الإرسال.')

  const result = await send(payload, webhook, {
    messageId: String(delivery.messageId),
    content,
    createdAt: String(delivery.createdAt),
  })
  const attempts = Number(delivery.attempts ?? 0) + 1
  const isLast = attempts >= WEBHOOK_MAX_ATTEMPTS
  await save({
    status: result.ok ? 'success' : isLast ? 'failed' : 'pending',
    attempts,
    responseStatus: result.status,
    error: result.error,
    lastAttemptAt: new Date().toISOString(),
  })
  if (!result.ok && !isLast) {
    throw new Error(`Webhook delivery ${String(id)} failed (${result.status ?? 'no response'})`)
  }
  return { output: { result: result.ok ? 'success' : 'failed' } }
}

/** Daily: keep the delivery log short. Waiting deliveries are never removed. */
export async function pruneWebhookDeliveries({
  req,
}: {
  req: PayloadRequest
}): Promise<{ output: Record<string, never> }> {
  const before = new Date(Date.now() - DELIVERY_LOG_DAYS * 24 * 60 * 60 * 1000).toISOString()
  await req.payload.db.deleteMany({
    collection: 'webhook-deliveries',
    where: { and: [{ createdAt: { less_than: before } }, { status: { not_equals: 'pending' } }] },
  })
  return { output: {} }
}
