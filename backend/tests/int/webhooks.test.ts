/**
 * Webhooks end to end: a real receiver in this process, the running app and
 * its database. Run it like access-and-preview.test.ts. A production build
 * also needs WEBHOOK_ALLOW_PRIVATE_URLS=true, because the receiver is local.
 */

import { createHmac } from 'node:crypto'
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const BASE = (process.env.TEST_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const PASSWORD = process.env.SEED_PASSWORD || 'ChatrixPress#2026'

type Json = Record<string, any>

async function api(path: string, token?: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `JWT ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, text, body: (text.startsWith('{') ? JSON.parse(text) : {}) as Json }
}

async function login(email: string): Promise<string> {
  const { body } = await api('/users/login', undefined, 'POST', { email, password: PASSWORD })
  return body.token
}

const received: Array<{ path: string; headers: IncomingHttpHeaders; raw: string; event: Json }> = []

async function waitFor<T>(find: () => T | undefined | Promise<T | undefined>, ms = 30_000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const found = await find()
    if (found) return found
    if (Date.now() > end) throw new Error('timed out waiting for the webhook')
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

/** Longer than two runs of the 5-second queue. */
const quietPeriod = () => new Promise((resolve) => setTimeout(resolve, 11_000))

const eventsFor = (id: unknown, path = '/ok') =>
  received.filter((entry) => entry.path === path && entry.event.data.id === String(id))

describe('webhooks', () => {
  let server: Server
  let receiver = ''
  let admin = ''
  let author = ''
  let webhook: Json = {}
  let secret = ''
  let brokenIsDown = true
  const cleanup: string[] = []

  beforeAll(async () => {
    server = createServer((request, response) => {
      const chunks: Buffer[] = []
      request.on('data', (chunk: Buffer) => chunks.push(chunk))
      request.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8')
        const path = request.url ?? ''
        received.push({ path, headers: request.headers, raw, event: JSON.parse(raw) })
        response.writeHead(path === '/broken' && brokenIsDown ? 503 : 200).end()
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    receiver = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    admin = await login('admin@chatrixpress.local')
    author = await login('author.a@chatrixpress.local')
    // Only a name and a URL are needed.
    const created = await api('/webhooks', admin, 'POST', { name: 'int ok', url: `${receiver}/ok` })
    expect(created.status, created.text).toBe(201)
    webhook = created.body.doc
    cleanup.push(`/webhooks/${webhook.id}`)
    secret = (await api(`/webhooks/${webhook.id}/reveal-secret`, admin, 'POST')).body.secret
  })

  afterAll(async () => {
    for (const path of cleanup.reverse()) await api(path, admin, 'DELETE')
    server.close()
  })

  async function publish(data: Json = {}): Promise<Json> {
    const { body: found } = await api('/articles?limit=1&depth=0&where[_status][equals]=published', admin)
    const source = found.docs[0]
    const created = await api('/articles', admin, 'POST', {
      title: `مقال ويب هوك ${Date.now()}`,
      content: source.content,
      coverImage: source.coverImage,
      category: source.category,
      _status: 'published',
      ...data,
    })
    expect(created.status, created.text).toBe(201)
    cleanup.push(`/articles/${created.body.doc.id}`)
    return created.body.doc
  }

  it('is closed to visitors and authors, and never lists the key', async () => {
    expect(webhook).toMatchObject({ enabled: true, sendBreakingNews: true, sendArticles: true })
    for (const token of [undefined, author]) {
      expect((await api('/webhooks', token)).status).toBe(403)
      expect((await api(`/webhooks/${webhook.id}`, token)).status).toBe(403)
      expect((await api('/webhook-deliveries', token)).status).toBe(403)
      expect((await api('/webhooks', token, 'POST', { name: 'x', url: receiver })).status).toBe(403)
      expect((await api(`/webhooks/${webhook.id}`, token, 'PATCH', { enabled: false })).status).toBe(403)
      for (const action of ['reveal-secret', 'rotate-secret', 'test']) {
        expect((await api(`/webhooks/${webhook.id}/${action}`, token, 'POST')).status).toBe(403)
      }
      expect((await api('/webhook-deliveries/1/resend', token, 'POST')).status).toBe(403)
    }
    expect((await api('/webhook-deliveries', admin, 'POST', { title: 'x' })).status).toBe(403)

    const list = await api('/webhooks?showHiddenFields=true', admin)
    expect(list.status).toBe(200)
    expect(list.text).not.toContain('secret')
    expect(secret).toMatch(/^whsec_/)
    // The key cannot be chosen from outside.
    await api(`/webhooks/${webhook.id}`, admin, 'PATCH', { secret: 'mine' })
    expect((await api(`/webhooks/${webhook.id}/reveal-secret`, admin, 'POST')).body.secret).toBe(secret)
  })

  it('rejects unsafe URLs', async () => {
    for (const url of ['', 'nonsense', 'ftp://example.com', 'https://a:b@example.com']) {
      expect((await api('/webhooks', admin, 'POST', { name: 'bad', url })).status, url).toBe(400)
    }
  })

  it('sends a signed test message', async () => {
    const result = await api(`/webhooks/${webhook.id}/test`, admin, 'POST')
    expect(result.body).toEqual({ ok: true, status: 200, error: null })
    const { headers, raw, event } = received.at(-1)!
    expect(event.test).toBe(true)
    const expected = createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
      .update(`${headers['webhook-id']}.${headers['webhook-timestamp']}.${raw}`)
      .digest('base64')
    expect(headers['webhook-signature']).toBe(`v1,${expected}`)
  })

  it('sends a normal headline with its image, a video, and a YouTube link', async () => {
    const upload = async (collection: string, name: string, bytes: Buffer, type: string, data: Json) => {
      const form = new FormData()
      form.append('_payload', JSON.stringify(data))
      form.append('file', new Blob([new Uint8Array(bytes)], { type }), name)
      const response = await fetch(`${BASE}/api/${collection}`, {
        method: 'POST',
        headers: { authorization: `JWT ${author}` },
        body: form,
      })
      const { doc } = (await response.json()) as Json
      expect(response.status).toBe(201)
      cleanup.push(`/${collection}/${doc.id}`)
      return doc.id as number
    }
    const stamp = Date.now()
    const jpeg = await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#246' } })
      .jpeg()
      .toBuffer()
    const mp4 = Buffer.alloc(64)
    mp4.writeUInt32BE(0x20, 0)
    mp4.write('ftypisom', 4, 'ascii')
    const image = await upload('media', `wh-${stamp}.jpg`, jpeg, 'image/jpeg', { alt: 'صورة' })
    const video = await upload('videos', `wh-${stamp}.mp4`, mp4, 'video/mp4', { title: 'فيديو' })
    const youtube = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'

    const added: string[] = []
    // One at a time: each save rewrites the whole list.
    for (const [key, extra] of Object.entries({
      image: { image, breaking: false },
      video: { video },
      youtube: { url: youtube },
    })) {
      const headline = `وسائط ${key} ${stamp}`
      const saved = await api('/breaking-news/quick-add', author, 'POST', { headline, ...extra })
      expect(saved.status, saved.text).toBe(201)
      added.push(headline)
    }
    const [forImage, forVideo, forYoutube] = await Promise.all(
      added.map((title) => waitFor(() => received.find((item) => item.event.data.title === title))),
    )

    expect(forImage.event.text).toBe(added[0])
    expect(forImage.event.data).toMatchObject({
      breaking: false,
      mediaType: 'image',
      mediaMimeType: 'image/jpeg',
    })
    expect(forVideo.event.text).toBe(`عاجل: ${added[1]}`)
    expect(forVideo.event.data).toMatchObject({
      breaking: true,
      mediaType: 'video',
      mediaMimeType: 'video/mp4',
      mediaSize: mp4.length,
    })
    // Anyone can download the files, and the size is the real one.
    for (const { event } of [forImage, forVideo]) {
      const file = await fetch(event.data.mediaUrl)
      expect(file.status).toBe(200)
      expect((await file.arrayBuffer()).byteLength).toBe(event.data.mediaSize)
    }
    expect(forYoutube.event.text).toContain(youtube)
    expect(forYoutube.event.data).toMatchObject({ mediaType: 'video', mediaUrl: null, url: youtube })

    const page = await (await fetch(`${BASE}/`)).text()
    expect(page).toContain(added[0])
    for (const entry of [forImage, forVideo, forYoutube]) {
      await api('/breaking-news/quick-delete', admin, 'POST', { id: entry.event.data.id })
    }
    const bad = await api('/breaking-news/quick-add', author, 'POST', { headline: 'x', image: 99999999 })
    expect(bad.status).toBe(400)
  })

  // Independent of each other; together because one waits a minute for a retry.
  it.concurrent('sends breaking news added by an author, once', async () => {
    const headline = `عاجل ويب هوك ${Date.now()}`
    await api('/breaking-news/quick-add', author, 'POST', { headline })
    const entry = await waitFor(() => received.find((item) => item.event.data.title === headline))
    expect(entry.event).toMatchObject({ type: 'breaking_news.created', test: false, text: headline })
    // Editing the headline is not new news.
    const id = entry.event.data.id
    await api('/breaking-news/quick-update', admin, 'POST', { id, headline: `${headline} معدل` })
    await quietPeriod()
    expect(eventsFor(id)).toHaveLength(1)
    await api('/breaking-news/quick-delete', admin, 'POST', { id })
  })

  it.concurrent('sends an article once: not as a draft, on edits, or when published again', async () => {
    const draft = await publish({ _status: 'draft' })
    const old = await publish({ publishedAt: new Date(Date.now() - 48 * 3_600_000).toISOString() })
    await quietPeriod()
    expect(eventsFor(draft.id)).toHaveLength(0)
    expect(eventsFor(old.id)).toHaveLength(0)

    const save = (data: Json, query = '') =>
      api(`/articles/${draft.id}${query}`, admin, 'PATCH', data)
    await save({ _status: 'published' })
    const entry = await waitFor(() => eventsFor(draft.id)[0])
    expect(entry.event.type).toBe('article.published')
    expect(new URL(entry.event.data.url).pathname).toBe(`/${draft.id}`)
    expect(entry.event.data.imageUrl).toMatch(/^http/)
    expect(entry.event.text).toContain(draft.title)

    await save({ title: `${draft.title} ب`, _status: 'published' })
    await save({ title: `${draft.title} ج`, _status: 'draft' }, '?draft=true')
    await save({ _status: 'published' })
    await save({ _status: 'draft' })
    await save({ _status: 'published' })
    await quietPeriod()
    expect(eventsFor(draft.id)).toHaveLength(1)
  })

  it.concurrent('waits for a future publish date, and follows it when it moves', async () => {
    const article = await publish({ publishedAt: new Date(Date.now() + 3_600_000).toISOString() })
    await quietPeriod()
    expect(eventsFor(article.id)).toHaveLength(0)
    await api(`/articles/${article.id}`, admin, 'PATCH', {
      publishedAt: new Date().toISOString(),
      _status: 'published',
    })
    await waitFor(() => eventsFor(article.id)[0])
  })

  it.concurrent('logs failures, resends, and respects the switches', async () => {
    const created = await api('/webhooks', admin, 'POST', {
      name: 'int broken',
      url: `${receiver}/broken`,
      sendBreakingNews: false,
    })
    const broken = created.body.doc
    cleanup.push(`/webhooks/${broken.id}`)
    const article = await publish()
    const log = async () => {
      const query = `where[webhook][equals]=${broken.id}&where[sourceId][equals]=${article.id}&depth=0`
      return (await api(`/webhook-deliveries?${query}`, admin)).body.docs as Json[]
    }
    const failed = await waitFor(async () => (await log()).find((row) => row.attempts === 1))
    expect(failed).toMatchObject({ status: 'pending', responseStatus: 503, sourceId: String(article.id) })
    // The healthy receiver is not affected by the broken one.
    await waitFor(() => eventsFor(article.id)[0])

    // Paused: the waiting message is not sent, and can be resent afterwards.
    expect((await api(`/webhook-deliveries/${failed.id}/resend`, admin, 'POST')).status).toBe(409)
    await api(`/webhooks/${broken.id}`, admin, 'PATCH', { enabled: false })
    await waitFor(async () => (await log()).find((row) => row.status === 'cancelled'), 90_000)
    brokenIsDown = false
    await api(`/webhooks/${broken.id}`, admin, 'PATCH', { enabled: true })
    expect((await api(`/webhook-deliveries/${failed.id}/resend`, admin, 'POST')).status).toBe(200)
    await waitFor(async () => (await log()).find((row) => row.status === 'success'))
    const ids = eventsFor(article.id, '/broken').map((entry) => entry.headers['webhook-id'])
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(1)

    // Deleting a webhook deletes its log.
    await api(`/webhooks/${broken.id}`, admin, 'DELETE')
    expect(await log()).toEqual([])
  })

  it('replaces the key immediately', async () => {
    const rotated = await api(`/webhooks/${webhook.id}/rotate-secret`, admin, 'POST')
    expect(rotated.body.secret).toMatch(/^whsec_/)
    expect(rotated.body.secret).not.toBe(secret)
  })
})
