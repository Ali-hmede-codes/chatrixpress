import { createHmac } from 'node:crypto'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { hostname } from 'node:os'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  checkWebhookUrl,
  isPublicAddress,
  privateWebhookUrlsAllowed,
} from '../../src/features/webhooks/lib/address'
import {
  addedBreakingItems,
  articleEvent,
  breakingNewsEvent,
  eventBody,
  shouldAnnounceArticle,
} from '../../src/features/webhooks/lib/events'
import { sendWebhook } from '../../src/features/webhooks/lib/send'
import {
  generateWebhookSecret,
  isWebhookSecret,
  signedHeaders,
} from '../../src/features/webhooks/lib/signature'

describe('webhook address rules', () => {
  it('only treats public internet addresses as public', () => {
    for (const address of ['8.8.8.8', '172.32.0.1', '2606:4700:4700::1111']) {
      expect(isPublicAddress(address), address).toBe(true)
    }
    for (const address of [
      '0.0.0.0', '10.1.2.3', '100.64.0.1', '127.0.0.1', '169.254.169.254', '172.18.0.2',
      '192.168.1.1', '224.0.0.1', '255.255.255.255', '::', '::1', '::ffff:127.0.0.1',
      '64:ff9b::7f00:1', 'fc00::1', 'fe80::1', '2001:db8::1', '2002:7f00:1::', 'postgres', '',
    ]) {
      expect(isPublicAddress(address), address).toBe(false)
    }
  })

  it('accepts only https links to public hosts in production', () => {
    expect(checkWebhookUrl(' https://example.com/b/webhook ', false).ok).toBe(true)
    for (const url of [
      '', null, 'example.com/webhook', 'http://example.com', 'ftp://example.com',
      'https://user:pass@example.com', 'https://localhost/x', 'https://127.0.0.1/x',
      'https://2130706433/x', 'https://0x7f.1/x', 'https://[::1]/x',
      'https://[::ffff:127.0.0.1]/x', `https://example.com/${'a'.repeat(2000)}`,
    ]) {
      expect(checkWebhookUrl(url, false).ok, String(url)).toBe(false)
    }
  })

  it('allows private hosts only outside production or when asked to', () => {
    expect(checkWebhookUrl('http://localhost:4000/x', true).ok).toBe(true)
    expect(privateWebhookUrlsAllowed({ NODE_ENV: 'production' })).toBe(false)
    expect(privateWebhookUrlsAllowed({ NODE_ENV: 'development' })).toBe(true)
    expect(
      privateWebhookUrlsAllowed({ NODE_ENV: 'production', WEBHOOK_ALLOW_PRIVATE_URLS: 'true' }),
    ).toBe(true)
  })
})

describe('webhook signature', () => {
  it('matches the published Standard Webhooks example', () => {
    const headers = signedHeaders({
      secret: 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw',
      messageId: 'msg_p5jXN8AQM9LWM0D4loKWxJek',
      body: '{"test": 2432232314}',
      now: new Date(1614265330 * 1000),
    })
    expect(headers['webhook-timestamp']).toBe('1614265330')
    expect(headers['webhook-signature']).toBe('v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=')
  })

  it('creates a different valid key every time', () => {
    const secret = generateWebhookSecret()
    expect(isWebhookSecret(secret)).toBe(true)
    expect(generateWebhookSecret()).not.toBe(secret)
    expect(isWebhookSecret('whsec_short')).toBe(false)
  })
})

describe('webhook events', () => {
  const article = {
    id: 7,
    title: 'عنوان الخبر',
    slug: 'عنوان-الخبر',
    excerpt: 'ملخص',
    breaking: false,
    category: { id: 3, title: 'سياسة' },
    tags: [{ id: 1, title: 'وسم' }, 9],
    authorName: 'الكاتب',
    coverImage: { url: '/api/media/file/a.webp', sizes: { og: { url: '/api/media/file/a-og.webp' } } },
    publishedAt: '2026-12-26T10:00:00.000Z',
  }

  it('describes an article with absolute links and a ready message', () => {
    const { data, text } = articleEvent(article)
    expect(data.url).toMatch(/^http:\/\/localhost:3000\/article\/7\/%D8/)
    expect(data.imageUrl).toBe('http://localhost:3000/api/media/file/a-og.webp')
    expect(data.category).toEqual({ id: '3', title: 'سياسة' })
    expect(data.tags).toEqual(['وسم'])
    expect(text).toBe(`عنوان الخبر\n\nملخص\n\n${data.url}`)
    expect(articleEvent({ ...article, breaking: true }).text).toMatch(/^عاجل: عنوان الخبر/)
  })

  it('describes breaking news without repeating the word عاجل', () => {
    const plain = breakingNewsEvent({ id: 'a', headline: 'خبر', url: '/article/7' })
    expect(plain.text).toBe('عاجل: خبر\n\nhttp://localhost:3000/article/7')
    const prefixed = breakingNewsEvent({ id: 'a', headline: 'عاجل: خبر' })
    expect(prefixed.text).toBe('عاجل: خبر')
    expect(prefixed.data.url).toBeNull()
  })

  it('marks a normal headline and adds no عاجل to its message', () => {
    const { data, text } = breakingNewsEvent({ id: 'a', headline: 'خبر', breaking: false })
    expect(text).toBe('خبر')
    expect(data).toEqual({
      id: 'a',
      title: 'خبر',
      url: null,
      breaking: false,
      mediaType: 'text',
      mediaUrl: null,
      mediaMimeType: null,
      mediaSize: null,
      publishedAt: null,
    })
  })

  it('gives a downloadable file for images and videos', () => {
    const image = {
      id: 1,
      url: '/api/media/file/a.jpg',
      mimeType: 'image/jpeg',
      filesize: 900,
      sizes: { large: { url: '/api/media/file/a-1400.jpg', mimeType: 'image/jpeg', filesize: 400 } },
    }
    expect(breakingNewsEvent({ id: 'a', headline: 'خبر', image }).data).toMatchObject({
      breaking: true,
      mediaType: 'image',
      mediaUrl: 'http://localhost:3000/api/media/file/a-1400.jpg',
      mediaMimeType: 'image/jpeg',
      mediaSize: 400,
    })
    // Small images have no 1400px copy.
    const small = { ...image, sizes: { large: { url: null } } }
    expect(breakingNewsEvent({ id: 'a', headline: 'خبر', image: small }).data).toMatchObject({
      mediaUrl: 'http://localhost:3000/api/media/file/a.jpg',
      mediaSize: 900,
    })
    const video = { id: 2, url: '/api/videos/file/a.mp4', mimeType: 'video/mp4', filesize: 5000 }
    expect(breakingNewsEvent({ id: 'a', headline: 'خبر', video }).data).toMatchObject({
      mediaType: 'video',
      mediaUrl: 'http://localhost:3000/api/videos/file/a.mp4',
      mediaMimeType: 'video/mp4',
      mediaSize: 5000,
    })
  })

  it('sends a YouTube video as a link, because there is no file to download', () => {
    const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    const { data, text } = breakingNewsEvent({ id: 'a', headline: 'خبر', url })
    expect(text).toBe(`عاجل: خبر\n\n${url}`)
    expect(data).toMatchObject({ url, mediaType: 'video', mediaUrl: null, mediaSize: null })
  })

  it('wraps every event in the same envelope', () => {
    const body = JSON.parse(
      eventBody({
        messageId: 'msg_1',
        siteName: 'الموقع',
        createdAt: '2026-12-26T10:00:00.000Z',
        content: articleEvent(article),
      }),
    )
    expect(Object.keys(body)).toEqual(['id', 'type', 'test', 'createdAt', 'site', 'text', 'data'])
    expect(body).toMatchObject({ id: 'msg_1', type: 'article.published', test: false })
  })

  it('finds only newly added breaking rows', () => {
    const a = { id: 'a', headline: 'أ' }
    const b = { id: 'b', headline: 'ب' }
    expect(addedBreakingItems([a], [b, { ...a, headline: 'معدّل' }])).toEqual([b])
    expect(addedBreakingItems(undefined, [a])).toEqual([a])
    expect(addedBreakingItems([a, b], [a])).toEqual([])
    expect(addedBreakingItems([], [{ id: 'c', headline: ' ' }, null])).toEqual([])
  })

  it('announces an article once, when readers can first see it', () => {
    const now = Date.parse('2026-12-26T12:00:00Z')
    const at = (hours: number) => new Date(now + hours * 3_600_000).toISOString()
    const live = (hours: number) => ({ _status: 'published', publishedAt: at(hours) })
    const draft = { _status: 'draft', publishedAt: null }
    expect(shouldAnnounceArticle(null, live(0), now)).toBe(true)
    expect(shouldAnnounceArticle(draft, live(0), now)).toBe(true)
    // Edits, drafts and old stories stay quiet.
    expect(shouldAnnounceArticle(live(-1), live(-1), now)).toBe(false)
    expect(shouldAnnounceArticle(live(-1), draft, now)).toBe(false)
    expect(shouldAnnounceArticle(null, live(-25), now)).toBe(false)
    // A future date waits, and moving it queues the new time.
    expect(shouldAnnounceArticle(null, live(5), now)).toBe(true)
    expect(shouldAnnounceArticle(live(5), live(0), now)).toBe(true)
    expect(shouldAnnounceArticle(live(-1), live(5), now)).toBe(true)
  })
})

describe('sending a webhook', () => {
  const secret = generateWebhookSecret()
  const received: Array<{ headers: IncomingMessage['headers']; body: string }> = []
  let server: Server
  let base = ''

  beforeAll(async () => {
    server = createServer((request, response) => {
      const chunks: Buffer[] = []
      request.on('data', (chunk: Buffer) => chunks.push(chunk))
      request.on('end', () => {
        received.push({ headers: request.headers, body: Buffer.concat(chunks).toString('utf8') })
        if (request.url === '/slow') return
        if (request.url === '/redirect') response.setHeader('location', '/ok')
        response.statusCode = { '/ok': 204, '/redirect': 302 }[request.url ?? ''] ?? 500
        response.end('ignored')
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })

  const send = (url: string, options: { allowPrivate?: boolean; timeoutMs?: number } = {}) =>
    sendWebhook({ url, secret, messageId: 'msg_1', body: '{"text":"عاجل"}', allowPrivate: true, ...options })

  it('delivers the exact signed bytes', async () => {
    expect(await send(`${base}/ok`)).toEqual({ ok: true, status: 204, error: null })
    const { headers, body } = received.at(-1)!
    expect(body).toBe('{"text":"عاجل"}')
    const expected = createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
      .update(`${headers['webhook-id']}.${headers['webhook-timestamp']}.${body}`)
      .digest('base64')
    expect(headers['webhook-signature']).toBe(`v1,${expected}`)
  })

  it('reports errors, never follows redirects and gives up on slow receivers', async () => {
    expect(await send(`${base}/error`)).toMatchObject({ ok: false, status: 500 })
    const before = received.length
    expect(await send(`${base}/redirect`)).toMatchObject({ ok: false, status: 302 })
    expect(received.length).toBe(before + 1)
    expect(await send(`${base}/slow`, { timeoutMs: 200 })).toMatchObject({ ok: false, status: null })
  })

  it('refuses a hostname that resolves to a private address', async () => {
    const before = received.length
    // This computer's own name passes the text check and is caught by DNS.
    const result = await send(`https://${hostname()}/x`, { allowPrivate: false })
    expect(result).toMatchObject({ ok: false, status: null })
    expect(result.error).toContain('عنوان داخلي')
    expect(received.length).toBe(before)
  })
})
