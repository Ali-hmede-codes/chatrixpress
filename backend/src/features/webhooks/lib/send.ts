/**
 * One webhook HTTP request. Server-only. Uses node:http(s) rather than fetch
 * because the address check has to run on the exact DNS answer being connected
 * to; checking first and letting fetch resolve again could be tricked by a
 * hostname that changes its answer. Redirects are never followed.
 */

import { lookup as dnsLookup } from 'node:dns'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { LookupFunction } from 'node:net'

import { checkWebhookUrl, isPublicAddress, privateWebhookUrlsAllowed } from './address'
import { signedHeaders } from './signature'

export const WEBHOOK_TIMEOUT_MS = 10_000

export type SendResult = {
  ok: boolean
  /** HTTP status, or null when there was no answer. */
  status: number | null
  /** Arabic reason for the admin; null on success. */
  error: string | null
}

const PRIVATE_ADDRESS = 'EPRIVATEADDRESS'

const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 0)
    if (addresses.length === 0 || addresses.some((entry) => !isPublicAddress(entry.address))) {
      const blocked: NodeJS.ErrnoException = new Error('Webhook host is not public')
      blocked.code = PRIVATE_ADDRESS
      return callback(blocked, '', 0)
    }
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

function describeError(error: unknown): string {
  const { code, name } = (error ?? {}) as { code?: string; name?: string }
  if (name === 'AbortError' || name === 'TimeoutError' || code === 'ABORT_ERR') {
    return 'لم يرد النظام خلال 10 ثوانٍ.'
  }
  if (code === PRIVATE_ADDRESS) return 'الرابط يشير إلى عنوان داخلي، ولذلك مُنع الإرسال.'
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return 'لم يُعثر على عنوان الموقع. تأكد من الرابط.'
  if (code === 'ECONNREFUSED') return 'رفض النظام الاتصال. تأكد من أنه يعمل.'
  if (code?.includes('CERT') || code?.includes('SIGNATURE') || code?.startsWith('ERR_TLS')) {
    return 'شهادة HTTPS في النظام المستقبِل غير صالحة.'
  }
  return `تعذّر الاتصال${code ? ` (${code})` : ''}.`
}

function describeStatus(status: number): string {
  if (status >= 300 && status < 400) {
    return `النظام حوّل الطلب إلى رابط آخر (${status}). ضع الرابط النهائي مباشرة.`
  }
  return `رد النظام بالرمز ${status}، والمطلوب رمز نجاح مثل 200.`
}

export async function sendWebhook(args: {
  url: string
  secret: string
  messageId: string
  body: string
  allowPrivate?: boolean
  timeoutMs?: number
}): Promise<SendResult> {
  const allowPrivate = args.allowPrivate ?? privateWebhookUrlsAllowed()
  const target = checkWebhookUrl(args.url, allowPrivate)
  if (!target.ok) return { ok: false, status: null, error: target.error }

  const body = Buffer.from(args.body, 'utf8')
  const send = target.url.protocol === 'https:' ? httpsRequest : httpRequest

  try {
    const status = await new Promise<number>((resolve, reject) => {
      const request = send(
        target.url,
        {
          method: 'POST',
          agent: false,
          signal: AbortSignal.timeout(args.timeoutMs ?? WEBHOOK_TIMEOUT_MS),
          ...(allowPrivate ? {} : { lookup: publicOnlyLookup }),
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': body.length,
            'User-Agent': 'ChatrixPress-Webhooks/1.0',
            ...signedHeaders(args),
          },
        },
        (response) => {
          // Only the status matters; the answer's body is never read or stored.
          resolve(response.statusCode ?? 0)
          response.destroy()
        },
      )
      request.on('error', reject)
      request.end(body)
    })
    const ok = status >= 200 && status < 300
    return { ok, status, error: ok ? null : describeStatus(status) }
  } catch (error) {
    return { ok: false, status: null, error: describeError(error) }
  }
}
