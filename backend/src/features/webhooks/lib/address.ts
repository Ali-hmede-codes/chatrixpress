/**
 * Where a webhook may be sent (docs/25-webhooks.md section 5). The server makes
 * these requests itself, so a URL must never reach the VPS's own services
 * (database, Docker network, cloud metadata). Server-only.
 */

import { BlockList, isIP } from 'node:net'

export const WEBHOOK_URL_MAX_LENGTH = 2000

const blockedIPv4 = new BlockList()
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedIPv4.addSubnet(network, prefix, 'ipv4')
}

const globalIPv6 = new BlockList()
globalIPv6.addSubnet('2000::', 3, 'ipv6')

// Ranges inside 2000::/3 that are documentation-only or carry an IPv4 address.
const blockedIPv6 = new BlockList()
blockedIPv6.addSubnet('2001::', 32, 'ipv6')
blockedIPv6.addSubnet('2001:db8::', 32, 'ipv6')
blockedIPv6.addSubnet('2002::', 16, 'ipv6')

/** True only for addresses on the public internet. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 4) return !blockedIPv4.check(address, 'ipv4')
  if (family === 6) {
    return globalIPv6.check(address, 'ipv6') && !blockedIPv6.check(address, 'ipv6')
  }
  return false
}

/**
 * Local development may post to localhost over http. In production this needs
 * an explicit server setting, for a receiver running on the same machine.
 */
export function privateWebhookUrlsAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== 'production' || env.WEBHOOK_ALLOW_PRIVATE_URLS === 'true'
}

/** Hostname without the brackets URL keeps around IPv6 literals. */
export function bareHostname(url: URL): string {
  return url.hostname.replace(/^\[|\]$/g, '')
}

export type WebhookUrlCheck = { ok: true; url: URL } | { ok: false; error: string }

/** Checks everything that can be known without DNS; sending checks DNS again. */
export function checkWebhookUrl(
  value: unknown,
  allowPrivate: boolean = privateWebhookUrlsAllowed(),
): WebhookUrlCheck {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return { ok: false, error: 'اكتب الرابط الذي سيستقبل الأخبار.' }
  if (raw.length > WEBHOOK_URL_MAX_LENGTH) return { ok: false, error: 'الرابط طويل جدًا.' }
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { ok: false, error: 'الرابط غير صالح. مثال: https://example.com/webhook' }
  }
  if (url.protocol !== 'https:' && !(allowPrivate && url.protocol === 'http:')) {
    return { ok: false, error: 'يجب أن يبدأ الرابط بـ https:// لحماية البيانات.' }
  }
  if (url.username || url.password) {
    return { ok: false, error: 'لا تضع اسم مستخدم أو كلمة مرور داخل الرابط.' }
  }
  const host = bareHostname(url)
  const isLocalName = host === 'localhost' || host.endsWith('.localhost')
  if (!allowPrivate && (isLocalName || (isIP(host) !== 0 && !isPublicAddress(host)))) {
    return { ok: false, error: 'لا يمكن الإرسال إلى عنوان داخلي. استخدم رابطًا عامًا.' }
  }
  return { ok: true, url }
}
