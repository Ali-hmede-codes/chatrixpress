/**
 * Trending modes end to end on the homepage and /trending. Run it like
 * access-and-preview.test.ts. It restores the homepage settings and deletes
 * the articles it creates.
 */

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

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()

/** Article ids in display order; each card links to its article twice. */
function linkedIds(html: string): number[] {
  const ids = [...html.matchAll(/<a[^>]+href="\/article\/(\d+)\//g)].map((match) => Number(match[1]))
  return ids.filter((id, index) => id !== ids[index - 1])
}

async function homepageSection(): Promise<number[] | null> {
  const html = await (await fetch(`${BASE}/`)).text()
  const section = html.match(/<section class="[^"]*trending-section"[\s\S]*?<\/section>/)
  return section ? linkedIds(section[0]) : null
}

/** Every page of /trending in order. */
async function trendingPage(): Promise<number[]> {
  const ids: number[] = []
  for (let page = 1; ; page += 1) {
    const response = await fetch(`${BASE}${page === 1 ? '/trending' : `/trending/page/${page}`}`)
    if (response.status === 404) return ids
    expect(response.status).toBe(200)
    const html = await response.text()
    ids.push(...linkedIds(html.slice(html.indexOf('<main'), html.indexOf('</main>'))))
  }
}

describe('trending modes', () => {
  let admin = ''
  let original: Json = {}
  let pins: number[] = []
  const created: Record<string, number> = {}

  const setHomepage = async (data: Json) => {
    const saved = await api('/globals/homepage', admin, 'POST', data)
    expect(saved.status, saved.text).toBe(200)
  }

  beforeAll(async () => {
    admin = await login('admin@chatrixpress.local')
    original = (await api('/globals/homepage?depth=0', admin)).body
    const { body: oldest } = await api(
      '/articles?limit=2&depth=0&sort=publishedAt&where[_status][equals]=published&where[trending][not_equals]=true',
      admin,
    )
    pins = oldest.docs.map((doc: Json) => doc.id)
    expect(pins).toHaveLength(2)
    const { content, coverImage, category } = oldest.docs[0]

    const create = async (key: string, data: Json) => {
      const res = await api('/articles', admin, 'POST', {
        title: `رائج ${key} ${Date.now()}`,
        content,
        coverImage,
        category,
        _status: 'published',
        ...data,
      })
      expect(res.status, res.text).toBe(201)
      created[key] = res.body.doc.id
    }
    await create('automatic', { breaking: true, featured: true })
    await create('flagged', { trending: true, trendingUntil: inHours(24) })
    await create('expired', { trending: true, trendingUntil: inHours(-1), breaking: true })
    await create('future', { publishedAt: inHours(6), breaking: true, trending: true })
    await create('draft', { _status: 'draft', trending: true, breaking: true })
  })

  afterAll(async () => {
    for (const id of Object.values(created)) await api(`/articles/${id}`, admin, 'DELETE')
    await setHomepage({
      trendingMode: original.trendingMode,
      trendingStories: original.trendingStories ?? [],
    })
  })

  const expectClean = (ids: number[]) => {
    expect(new Set(ids).size).toBe(ids.length)
    for (const key of ['expired', 'future', 'draft']) expect(ids).not.toContain(created[key])
  }

  it('mixed: pins, then flagged articles, then automatic ones on both pages', async () => {
    await setHomepage({ trendingMode: 'mixed', trendingStories: [...pins].reverse() })
    const [home, page] = await Promise.all([homepageSection(), trendingPage()])
    expect(home).toHaveLength(5)
    for (const ids of [home!, page]) {
      expect(ids.slice(0, 2)).toEqual([...pins].reverse())
      expectClean(ids)
    }
    expect(page).toContain(created.flagged)
    expect(page.indexOf(created.automatic!)).toBeGreaterThan(page.indexOf(created.flagged!))
  })

  it('auto: the site chooses, and saved pins are kept for later', async () => {
    await setHomepage({ trendingMode: 'auto', trendingStories: pins })
    const [home, page] = await Promise.all([homepageSection(), trendingPage()])
    expect(home).toHaveLength(5)
    expect(page.slice(0, 5)).toContain(created.automatic)
    expect(pins).not.toContain(page[0])
    expect(home).not.toContain(pins[0])
    for (const ids of [home!, page]) expectClean(ids)
    const saved = (await api('/globals/homepage?depth=0', admin)).body
    expect(saved.trendingStories).toEqual(pins)
  })

  it('manual: only what an admin picked, and nothing when nothing is picked', async () => {
    await setHomepage({ trendingMode: 'manual', trendingStories: pins })
    const [home, page] = await Promise.all([homepageSection(), trendingPage()])
    expect(page.slice(0, 2)).toEqual(pins)
    expect(page).toContain(created.flagged)
    expect(home).toEqual(page.slice(0, 5))
    for (const ids of [home!, page]) {
      expect(ids).not.toContain(created.automatic)
      expectClean(ids)
    }

    const { body: flagged } = await api(
      '/articles?limit=100&depth=0&where[trending][equals]=true&where[_status][equals]=published',
      admin,
    )
    const flaggedIds: number[] = flagged.docs.map((doc: Json) => doc.id)
    const setFlag = (trending: boolean) =>
      Promise.all(flaggedIds.map((id) => api(`/articles/${id}`, admin, 'PATCH', { trending })))
    try {
      await setFlag(false)
      await setHomepage({ trendingStories: [] })
      expect(await homepageSection()).toBeNull()
      expect(await trendingPage()).toEqual([])
    } finally {
      await setFlag(true)
    }
  })

  it('accepts only the three modes, and only from an admin', async () => {
    const author = await login('author.a@chatrixpress.local')
    const change = { trendingMode: 'auto' }
    expect((await api('/globals/homepage', author, 'POST', change)).status).toBe(403)
    expect((await api('/globals/homepage', undefined, 'POST', change)).status).toBe(403)
    expect((await api('/globals/homepage', admin, 'POST', { trendingMode: 'views' })).status).toBe(400)
  })
})
