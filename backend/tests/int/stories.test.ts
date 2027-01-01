/**
 * Stories end to end: who can add, see, hide and delete them, and where they
 * appear. Run it like ads.test.ts. It removes everything it creates.
 */

import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const BASE = (process.env.TEST_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const PASSWORD = process.env.SEED_PASSWORD || 'ChatrixPress#2026'
const RUN = `قصة ${Date.now()}`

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

describe('stories', () => {
  let admin = ''
  let authorA = ''
  let authorB = ''
  let image: string | number = ''
  const created: Array<string | number> = []

  const story = (data: Json = {}) => ({ title: RUN, slides: [{ image, caption: 'تعليق' }], ...data })
  const update = (id: unknown, token: string | undefined, data: Json) =>
    api(`/stories/${id}`, token, 'PATCH', data)

  async function create(token: string, data: Json = {}): Promise<Json> {
    const result = await api('/stories', token, 'POST', story(data))
    expect(result.status, result.text).toBe(201)
    created.push(result.body.doc.id)
    return result.body.doc
  }

  beforeAll(async () => {
    ;[admin, authorA, authorB] = await Promise.all([
      login('admin@chatrixpress.local'),
      login('author.a@chatrixpress.local'),
      login('author.b@chatrixpress.local'),
    ])
    const bytes = await sharp({ create: { width: 540, height: 960, channels: 3, background: '#0b6478' } })
      .jpeg()
      .toBuffer()
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' }), 'int-story.jpg')
    form.append('_payload', JSON.stringify({ alt: 'صورة اختبار' }))
    const uploaded = await api('/media', authorA, 'POST', form)
    expect(uploaded.status, uploaded.text).toBe(201)
    image = uploaded.body.doc.id
  })

  afterAll(async () => {
    for (const id of created) await api(`/stories/${id}`, admin, 'DELETE')
    if (image) await api(`/media/${image}`, admin, 'DELETE')
  })

  it('shows an author’s story on the homepage and the stories page at once', async () => {
    const doc = await create(authorA, { publishedAt: '2020-01-01T00:00:00.000Z', homeUntil: null })
    expect(Date.now() - Date.parse(doc.publishedAt)).toBeLessThan(60_000)
    expect(Date.parse(doc.homeUntil) - Date.parse(doc.publishedAt)).toBe(24 * 3600_000)
    const home = await page('/')
    expect(home).toContain(RUN)
    // The row ends with a circle that opens all stories.
    expect(home).toMatch(/<a class="story-ring story-ring-more" href="\/stories"/)
    expect(await page('/stories')).toContain(RUN)
    expect((await api(`/stories/${doc.id}`)).status).toBe(200)
  })

  it('keeps guests and other authors out', async () => {
    const doc = await create(authorA)
    expect((await api('/stories', undefined, 'POST', story())).status).toBe(403)
    for (const token of [undefined, authorB]) {
      expect([403, 404]).toContain((await update(doc.id, token, { title: 'x' })).status)
      expect([403, 404]).toContain((await api(`/stories/${doc.id}`, token, 'DELETE')).status)
    }
    expect((await api(`/stories/${doc.id}`, authorB)).status).toBe(404)
  })

  it('does not let an author publish under another name', async () => {
    const own = await create(authorA)
    const other = await create(admin)
    const fake = await create(authorA, { author: other.author.id ?? other.author })
    expect(fake.author.id ?? fake.author).toEqual(own.author.id ?? own.author)
  })

  it('hides, shows again and deletes', async () => {
    const title = `${RUN} مخفية`
    const doc = await create(authorA, { title, published: false })
    expect(doc.publishedAt ?? null).toBeNull()
    expect((await api(`/stories/${doc.id}`)).status).toBe(404)
    expect(await page('/stories')).not.toContain(title)

    const shown = await update(doc.id, admin, { published: true, homeDuration: '3d' })
    const { publishedAt, homeUntil } = shown.body.doc
    expect(Date.parse(homeUntil) - Date.parse(publishedAt)).toBe(72 * 3600_000)
    expect(await page('/stories')).toContain(title)

    const edited = await update(doc.id, authorA, { homeDuration: 'always' })
    expect(edited.body.doc).toMatchObject({ publishedAt, homeUntil: null })
    expect(await page('/')).toContain(title)

    expect((await api(`/stories/${doc.id}`, authorA, 'DELETE')).status).toBe(200)
    expect(await page('/stories')).not.toContain(title)
  })

  it('refuses a story without a file, a title or a safe link', async () => {
    const bad = [
      { slides: [] },
      { slides: [{ caption: 'بلا ملف' }] },
      { title: '' },
      { slides: [{ image, url: 'javascript:alert(1)' }] },
      { slides: Array.from({ length: 11 }, () => ({ image })) },
    ]
    for (const data of bad) {
      expect((await api('/stories', authorA, 'POST', story(data))).status).toBe(400)
    }
  })

  it('disappears everywhere with the feature switch, and from the homepage with its own', async () => {
    await create(admin)
    try {
      await api('/globals/homepage', admin, 'POST', { showStories: false })
      expect(await page('/')).not.toContain('home-stories')
      expect(await page('/stories')).toContain(RUN)
      await api('/globals/feature-flags', admin, 'POST', { stories: false })
      expect((await fetch(`${BASE}/stories`)).status).toBe(404)
      expect(await page('/sitemap.xml')).not.toContain('/stories')
    } finally {
      await api('/globals/feature-flags', admin, 'POST', { stories: true })
      await api('/globals/homepage', admin, 'POST', { showStories: true })
    }
    expect(await page('/')).toContain('home-stories')
  })
})
