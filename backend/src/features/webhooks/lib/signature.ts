/**
 * Signing per the Standard Webhooks spec (https://www.standardwebhooks.com), so
 * receivers can use its ready-made libraries. Server-only.
 */

import { createHmac, randomBytes } from 'node:crypto'

const SECRET_PREFIX = 'whsec_'

export function generateWebhookSecret(): string {
  return `${SECRET_PREFIX}${randomBytes(32).toString('base64')}`
}

export function isWebhookSecret(value: unknown): value is string {
  return typeof value === 'string' && /^whsec_[A-Za-z0-9+/]{43}=$/.test(value)
}

/** Headers proving that `body` came from this site and was not changed. */
export function signedHeaders(args: {
  secret: string
  messageId: string
  body: string
  now?: Date
}): Record<string, string> {
  const timestamp = String(Math.floor((args.now ?? new Date()).getTime() / 1000))
  const key = Buffer.from(args.secret.slice(SECRET_PREFIX.length), 'base64')
  const signature = createHmac('sha256', key)
    .update(`${args.messageId}.${timestamp}.${args.body}`, 'utf8')
    .digest('base64')
  return {
    'webhook-id': args.messageId,
    'webhook-timestamp': timestamp,
    'webhook-signature': `v1,${signature}`,
  }
}
