/**
 * News brief end to end: settings, «refresh now», the homepage and a real
 * webhook receiver in this process. Run it like webhooks.test.ts. It restores
 * the settings and removes everything it added.
 */

import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const BASE = (process.env.TEST_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const PASSWORD = process.env.SEED_PASSWORD || 'ChatrixPress#2026'
const RUN = `كلمةتجربة${Date.now()}`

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
  return { status: response.status, body: (text.startsWith('{') ? JSON.parse(text) : {}) as Json }
}

async function login(email: string): Promise<string> {
  const { body } = await api('/users/login', undefined, 'POST', { email, password: PASSWORD })
  return body.token
}

/** Only the brief's own section: the news bars show the same headlines. */
async function briefSection(): Promise<string> {
  const html = await (await fetch(`${BASE}/`)).text()
  return html.match(/<section class="section-block news-brief".*?<\/section>/s)?.[0] ?? ''
}

describe('news brief', () => {
  const received: Json[] = []
  let server: Server
  let admin = ''
  let author = ''
  let webhookId: unknown
  let settingsBefore: Json = {}

  const saveSettings = (data: Json) => api('/globals/news-brief', admin, 'POST', data)
  const refresh = () => api('/globals/news-brief/refresh', admin, 'POST')
  const status = async () => (await api('/globals/news-brief/status', admin)).body
  const addHeadline = (headline: string, breaking: boolean) =>
    api('/breaking-news/quick-add', admin, 'POST', { headline, breaking, url: '/authors' })
  const ownRows = async () =>
    ((await api('/globals/breaking-news?depth=0', admin)).body.items as Json[]).filter((item) =>
      item.headline.includes(RUN),
    )
  const ownItems = async () =>
    (((await status()).current?.items ?? []) as Json[]).filter((item) => item.headline.includes(RUN))

  beforeAll(async () => {
    server = createServer((request, response) => {
      const chunks: Buffer[] = []
      request.on('data', (chunk) => chunks.push(chunk))
      request.on('end', () => {
        received.push(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        response.writeHead(204).end()
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    admin = await login('admin@chatrixpress.local')
    author = await login('author.a@chatrixpress.local')
    settingsBefore = (await api('/globals/news-brief?depth=0', admin)).body
    const created = await api('/webhooks', admin, 'POST', {
      name: 'تجربة الموجز',
      url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/brief`,
      sendBreakingNews: false,
      sendArticles: false,
    })
    webhookId = created.body.doc?.id
    await saveSettings({ enabled: false })
  })

  afterAll(async () => {
    const { current } = await status()
    for (const item of await ownItems()) {
      await api('/globals/news-brief/remove-item', admin, 'POST', { briefId: current.id, itemId: item.id })
    }
    for (const row of await ownRows()) {
      await api('/breaking-news/quick-delete', admin, 'POST', { id: row.id })
    }
    if (webhookId) await api(`/webhooks/${webhookId}`, admin, 'DELETE')
    const { enabled, words, interval, maxItems, position, afterCategory, sendWebhook } = settingsBefore
    await saveSettings({
      enabled: enabled === true,
      words: words ?? [],
      interval,
      maxItems,
      position,
      afterCategory: afterCategory ?? null,
      sendWebhook: sendWebhook === true,
    })
    await new Promise((resolve) => server.close(resolve))
  })

  it('is for admins only', async () => {
    for (const token of [undefined, author]) {
      expect((await api('/globals/news-brief/status', token)).status).toBe(403)
      expect((await api('/globals/news-brief/refresh', token, 'POST')).status).toBe(403)
      expect((await api('/globals/news-brief/remove-item', token, 'POST', {})).status).toBe(403)
      expect((await api('/globals/news-brief', token, 'POST', { enabled: true })).status).toBe(403)
      expect((await api('/news-briefs', token, 'POST', { count: 1 })).status).toBe(403)
    }
  })

  it('does nothing while it is off', async () => {
    expect((await refresh()).status).toBe(409)
    expect(await briefSection()).toBe('')
  })

  it('collects matching «عاجل» items, shows them and sends them once', async () => {
    await addHeadline(`زلزال ${RUN} أول`, true)
    await addHeadline(`زلزال ${RUN} عادي`, false)
    await addHeadline(`مباراة ${RUN}`, true)
    const saved = await saveSettings({ enabled: true, words: ['زِلْزال'], maxItems: 5, sendWebhook: true })
    expect(saved.status).toBe(200)

    await refresh()
    const items = await ownItems()
    expect(items.map((item) => item.headline)).toEqual([`زلزال ${RUN} أول`])
    const html = await briefSection()
    expect(html).toContain(`زلزال ${RUN} أول`)
    expect(html).not.toContain(`زلزال ${RUN} عادي`)
    // Always open: readers see the headlines without pressing anything.
    expect(html).not.toMatch(/aria-expanded|hidden=/)

    // Nothing new: the brief stays and nothing is sent again.
    const again = await refresh()
    expect(again.body.result).toEqual({ status: 'empty' })
    expect(await ownItems()).toEqual(items)

    await new Promise((resolve) => setTimeout(resolve, 12_000))
    expect(received).toHaveLength(1)
    expect(received[0]).toMatchObject({ type: 'news_brief.created', test: false })
    expect(received[0].text).toContain(`• زلزال ${RUN} أول\n${BASE}/authors`)
    expect(received[0].text).not.toContain('عادي')
  })

  it('does not change when the headline is edited or deleted', async () => {
    const before = await ownItems()
    const row = (await ownRows()).find((item) => item.id === before[0].id)!
    await api('/breaking-news/quick-update', admin, 'POST', { id: row.id, headline: `معدّل ${RUN}` })
    expect(await ownItems()).toEqual(before)
    await api('/breaking-news/quick-delete', admin, 'POST', { id: row.id })
    expect(await ownItems()).toEqual(before)
  })

  it('lets an admin remove a wrong headline for good', async () => {
    await saveSettings({ sendWebhook: false })
    await addHeadline(`زلزال ${RUN} خاطئ`, true)
    expect((await refresh()).body.result).toMatchObject({ status: 'created', count: 1, sent: false })
    const { current } = await status()
    const removed = await api('/globals/news-brief/remove-item', admin, 'POST', {
      briefId: current.id,
      itemId: current.items[0].id,
    })
    expect(removed.status).toBe(200)
    expect((await refresh()).body.result).toEqual({ status: 'empty' })
    // The previous brief is back, without the wrong headline.
    const html = await briefSection()
    expect(html).toContain(`زلزال ${RUN} أول`)
    expect(html).not.toContain('خاطئ')
  })

  it('refuses unusable words and a missing section', async () => {
    expect((await saveSettings({ words: ['؟!'] })).status).toBe(400)
    expect((await saveSettings({ position: 'afterSection', afterCategory: null })).status).toBe(400)
  })
})
