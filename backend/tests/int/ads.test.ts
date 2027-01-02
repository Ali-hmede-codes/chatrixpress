/**
 * Ads end to end: admin API, homepage, article page and ads.txt. Run it like
 * access-and-preview.test.ts, against a seeded throwaway database. It restores
 * the ad settings and removes the ads it creates.
 */

import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const BASE = (process.env.TEST_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const PASSWORD = process.env.SEED_PASSWORD || 'ChatrixPress#2026'

type Json = Record<string, any>

async function api(path: string, token?: string, method = 'GET', body?: unknown) {
  const form = body instanceof FormData
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `JWT ${token}` } : {}),
      ...(body === undefined || form ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, text, body: (text.startsWith('{') ? JSON.parse(text) : {}) as Json }
}

const login = async (email: string): Promise<string> =>
  (await api('/users/login', undefined, 'POST', { email, password: PASSWORD })).body.token

const page = async (path: string) => (await fetch(`${BASE}${path}`)).text()

/** The attributes of one `<ad-slot>`, or null when the place is empty. */
function slot(html: string, position: string): string | null {
  return new RegExp(`<ad-slot[^>]*data-position="${position}"[^>]*>`).exec(html)?.[0] ?? null
}

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()

describe('ads', () => {
  let admin = ''
  let author = ''
  let image: Json = {}
  let settings: Json = {}
  let articlePath = ''
  const created: Array<string | number> = []

  async function upload(width: number, height: number, token?: string) {
    const bytes = await sharp({ create: { width, height, channels: 3, background: '#0b6478' } }).png().toBuffer()
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), `int-${width}x${height}.png`)
    return api('/campaign-images', token, 'POST', form)
  }

  const ad = (data: Json = {}) => ({
    name: 'إعلان اختبار',
    url: 'https://example.com/int-ad',
    image: image.id,
    startAt: inMinutes(-5),
    endAt: inMinutes(60),
    positions: ['home_top'],
    ...data,
  })

  async function create(data: Json = {}): Promise<Json> {
    const result = await api('/campaigns', admin, 'POST', ad(data))
    expect(result.status, result.text).toBe(201)
    created.push(result.body.doc.id)
    return result.body.doc
  }

  async function configure(data: Json) {
    const result = await api('/globals/monetization', admin, 'POST', data)
    expect(result.status, result.text).toBe(200)
    return result.body.result as Json
  }

  const clear = async () => {
    for (const id of created.splice(0)) await api(`/campaigns/${id}`, admin, 'DELETE')
  }

  beforeAll(async () => {
    admin = await login('admin@chatrixpress.local')
    author = await login('author.a@chatrixpress.local')
    settings = (await api('/globals/monetization', admin)).body
    const uploaded = await upload(728, 90, admin)
    expect(uploaded.status, uploaded.text).toBe(201)
    image = uploaded.body.doc
    const latest = await api('/articles?limit=1&depth=0&sort=-publishedAt')
    const canonical = await fetch(`${BASE}/article/${latest.body.docs[0].id}`)
    articlePath = new URL(canonical.url).pathname
  })

  afterAll(async () => {
    await clear()
    await api(`/campaign-images/${image.id}`, admin, 'DELETE')
    const { id: _id, createdAt: _c, updatedAt: _u, globalType: _g, ...rest } = settings
    const empty = { adsenseClient: null, adsenseSlot: null, optadScript: null, adsTxt: null }
    await api('/globals/monetization', admin, 'POST', { ...empty, ...rest })
  })

  it('only admins manage ads and network codes', async () => {
    const own = await create()
    for (const token of [undefined, author]) {
      expect((await api('/campaigns', token, 'POST', ad())).status).toBe(403)
      expect((await api(`/campaigns/${own.id}`, token, 'PATCH', { enabled: false })).status).toBe(403)
      expect((await api(`/campaigns/${own.id}`, token, 'DELETE')).status).toBe(403)
      expect((await api('/globals/monetization', token, 'POST', { network: 'adsense' })).status).toBe(403)
      expect((await upload(300, 100, token)).status).toBe(403)
    }
    await clear()
  })

  it('visitors cannot read paused, ended or future ads', async () => {
    const running = await create()
    await create({ enabled: false, positions: ['home_after_top'] })
    await create({ startAt: inMinutes(-60), endAt: inMinutes(-1) })
    await create({ startAt: inMinutes(120), endAt: inMinutes(180), positions: ['home_bottom'] })
    for (const token of [undefined, author]) {
      const { body } = await api('/campaigns?depth=0', token)
      expect(body.docs.map((doc: Json) => doc.id)).toEqual([running.id])
    }
    expect((await api('/campaigns?depth=0', admin)).body.totalDocs).toBeGreaterThanOrEqual(4)
    await clear()
  })

  it('refuses unsafe links, wrong dates, no position and tiny pictures', async () => {
    for (const data of [
      { url: 'javascript:alert(1)' },
      { url: 'http://example.com' },
      { url: 'https://user:pass@example.com' },
      { endAt: inMinutes(-10) },
      { endAt: null },
      { positions: [] },
      { positions: ['somewhere'] },
      { image: null },
    ]) {
      expect((await api('/campaigns', admin, 'POST', ad(data))).status, JSON.stringify(data)).toBe(400)
    }
    expect((await upload(300, 20, admin)).status).toBe(400)
    const typed = await create({ url: 'example.com/typed' })
    expect(typed.url).toBe('https://example.com/typed')
    // A picture in use stays.
    expect((await api(`/campaign-images/${image.id}`, admin, 'DELETE')).status).toBe(400)
    await clear()
  })

  it('gives each place to one ad until it ends or is deleted', async () => {
    const holder = await create({ name: 'صاحب المكان', positions: ['home_top', 'article_rail'] })
    const post = (data: Json) => api('/campaigns', admin, 'POST', ad(data))

    const refused = await post({ positions: ['home_bottom', 'home_top'] })
    expect(refused.status).toBe(400)
    expect(refused.text).toContain('أعلى الصفحة')
    expect(refused.text).toContain('صاحب المكان')
    expect(refused.text).not.toContain('آخر الصفحة')

    // The holder can still be edited, and pausing it does not free its places.
    expect((await api(`/campaigns/${holder.id}`, admin, 'PATCH', { enabled: false })).status).toBe(200)
    expect((await post({})).status).toBe(400)

    // Another ad cannot move into a taken place, but may use a free one.
    const other = await create({ positions: ['home_bottom'] })
    const move = (positions: string[]) => api(`/campaigns/${other.id}`, admin, 'PATCH', { positions })
    expect((await move(['home_bottom', 'home_top'])).status).toBe(400)

    // Ended: the places are free, and the old ad cannot take them back.
    const past = { startAt: inMinutes(-60), endAt: inMinutes(-1) }
    expect((await api(`/campaigns/${holder.id}`, admin, 'PATCH', past)).status).toBe(200)
    expect((await move(['home_bottom', 'home_top'])).status).toBe(200)
    expect((await api(`/campaigns/${holder.id}`, admin, 'PATCH', { endAt: inMinutes(60) })).status).toBe(400)

    // Deleted: free again.
    await api(`/campaigns/${other.id}`, admin, 'DELETE')
    expect((await api(`/campaigns/${holder.id}`, admin, 'PATCH', { endAt: inMinutes(60) })).status).toBe(200)
    await clear()
  })

  it('shows an ad in its places, updates at once, and leaves no trace when empty', async () => {
    await configure({ adsEnabled: true, network: 'none' })
    for (const path of ['/', articlePath]) {
      expect(await page(path)).not.toMatch(/<ad-slot/)
    }

    const doc = await create({ positions: ['home_top', 'article_in_body_1', 'article_rail'] })
    const home = await page('/')
    expect(slot(home, 'home_top')).toContain('data-show="0"')
    expect(slot(home, 'home_bottom')).toBeNull()
    expect(home).toMatch(/href="https:\/\/example\.com\/int-ad"[^>]*rel="sponsored noopener"|rel="sponsored noopener"[^>]*href="https:\/\/example\.com\/int-ad"/)
    const article = await page(articlePath)
    expect(slot(article, 'article_rail')).toContain('data-show="0"')
    expect(slot(article, 'article_in_body_1')).toContain('data-show="0"')

    // A picture really opens.
    const file = await fetch(`${BASE}${image.url}`)
    expect(file.status).toBe(200)

    await api(`/campaigns/${doc.id}`, admin, 'PATCH', { enabled: false })
    expect(await page('/')).not.toMatch(/<ad-slot/)
    await clear()
  })

  it('shows own ads in the article panel, but never network ads', async () => {
    await configure({
      adsEnabled: true,
      network: 'adsense',
      adsenseClient: 'ca-pub-1234567890123456',
      adsenseSlot: '1234567890',
      networkPositions: ['article_top', 'article_after_body'],
    })
    await create({ positions: ['article_in_body_1', 'article_after_body', 'article_rail'] })
    // What the browser asks for when an article link is clicked on the homepage.
    const response = await fetch(`${BASE}${articlePath}`, { headers: { RSC: '1', 'Next-Url': '/' } })
    const panel = await response.text()
    const shown = (text: string) =>
      [...text.matchAll(/"data-position":"(\w+)"/g)].map((match) => match[1]).sort()
    expect(response.status).toBe(200)
    expect(panel).not.toContain('article-shell')
    expect(shown(panel)).toEqual(['article_after_body', 'article_in_body_1'])
    expect(panel).not.toContain('"data-net":"1"')
    // The full page still has the network.
    expect(slot(await page(articlePath), 'article_top')).toContain('data-show="net"')

    await configure({ network: 'none', adsenseClient: null, adsenseSlot: null, networkPositions: [] })
    await clear()
  })

  it('sends an ad that starts soon hidden, with its dates', async () => {
    const start = inMinutes(10)
    await create({ startAt: start })
    const tag = slot(await page('/'), 'home_top')
    expect(tag).toContain('data-show="none"')
    expect(tag).toContain(String(Date.parse(start)))
    await clear()
  })

  it('uses only the chosen network, behind the site’s own ads', async () => {
    const saved = await configure({
      adsEnabled: true,
      network: 'adsense',
      adsenseClient: '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456"></script>',
      adsenseSlot: '<ins class="adsbygoogle" data-ad-slot="9876543210"></ins>',
      networkPositions: ['home_top', 'home_bottom'],
    })
    expect(saved).toMatchObject({ adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '9876543210' })
    let home = await page('/')
    expect(slot(home, 'home_top')).toContain('data-show="net"')
    expect(home).toContain('adsbygoogle.js?client=ca-pub-1234567890123456')
    expect(home).not.toContain('optad360.io')

    await create()
    home = await page('/')
    expect(slot(home, 'home_top')).toMatch(/data-net="1"/)
    expect(slot(home, 'home_top')).toContain('data-show="0"')
    expect(slot(home, 'home_bottom')).toContain('data-show="net"')

    await configure({
      network: 'optad360',
      optadScript: '<script async src="//get.optad360.io/sf/int-test/plugin.min.js"></script>',
    })
    home = await page('/')
    expect(home).toContain('https://get.optad360.io/sf/int-test/plugin.min.js')
    expect(home).not.toContain('googlesyndication')

    await configure({ network: 'none' })
    home = await page('/')
    expect(home).not.toMatch(/googlesyndication|optad360\.io/)
    expect(slot(home, 'home_top')).toContain('data-show="0"')

    await configure({ network: 'optad360', adsEnabled: false })
    expect(await page('/')).not.toMatch(/<ad-slot|optad360\.io/)
    await clear()
  })

  it('refuses codes that are not from the network', async () => {
    for (const data of [
      { network: 'adsense', adsenseClient: 'hello', adsenseSlot: '1234567890' },
      { network: 'adsense', adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '' },
      { network: 'optad360', optadScript: '<script src="https://evil.example/a.js"></script>' },
      { network: 'optad360', optadScript: '//get.optad360.io/a.js', optadUnits: [{ position: 'home_top', code: '<img src=x onerror=alert(1)>' }] },
      { network: 'optad360', optadScript: '//get.optad360.io/a.js', adsTxt: 'not a line' },
    ]) {
      expect((await api('/globals/monetization', admin, 'POST', data)).status, JSON.stringify(data)).toBe(400)
    }
  })

  it('serves ads.txt from the settings', async () => {
    await configure({
      adsEnabled: true,
      network: 'adsense',
      adsenseClient: 'ca-pub-1234567890123456',
      adsenseSlot: '1234567890',
      adsTxt: 'example.com, 12, RESELLER',
    })
    const response = await fetch(`${BASE}/ads.txt`)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/plain')
    expect(await response.text()).toBe(
      'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\nexample.com, 12, RESELLER\n',
    )
  })
})
