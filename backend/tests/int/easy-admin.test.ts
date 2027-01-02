/**
 * The easier admin (ADR-0041): hidden homepage sections, opinion sections and
 * who can open the settings page. Run it like access-and-preview.test.ts. It restores the
 * homepage settings and the writer's picture.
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
  return { status: response.status, body: (await response.json()) as Json }
}

async function login(email: string): Promise<string> {
  const { body } = await api('/users/login', undefined, 'POST', { email, password: PASSWORD })
  return body.token
}

const adminPage = (path: string, token: string) =>
  fetch(`${BASE}${path}`, {
    headers: { cookie: `chatrixpress-token=${token}`, 'sec-fetch-site': 'same-origin' },
    redirect: 'manual',
  })

describe('easy admin', () => {
  let admin = ''
  let original: Json = {}

  beforeAll(async () => {
    admin = await login('admin@chatrixpress.local')
    original = (await api('/globals/homepage?depth=0', admin)).body
  })

  afterAll(async () => {
    const { sections, autoAddSections, excludedSectionCategories } = original
    await api('/globals/homepage', admin, 'POST', {
      sections,
      autoAddSections,
      excludedSectionCategories,
    })
  })

  it('hides a homepage section from readers and keeps its settings', async () => {
    const category = original.sections[0].category
    const show = async (visible: boolean) => {
      const saved = await api('/globals/homepage?depth=0', admin, 'POST', {
        autoAddSections: false,
        sections: [{ category, layout: 'featureListCards', visible }],
      })
      expect(saved.status).toBe(200)
      expect(saved.body.result.sections[0]).toMatchObject({ category, layout: 'featureListCards', visible })
      const html = await (await fetch(`${BASE}/`)).text()
      return html.match(/data-section-layout="featureListCards"/g)?.length ?? 0
    }
    expect(await show(true)).toBe(1)
    expect(await show(false)).toBe(0)
  })

  it('shows an opinion section of any category with its own title and the writer', async () => {
    const find = async (query: string) => (await api(`/articles?depth=0&limit=50&${query}`)).body.docs as Json[]
    const [opinion] = await find('where[articleType][equals]=opinion')
    const category = opinion.category
    const all = await find(`where[category][equals]=${category}`)
    const opinions = all.filter((article) => article.articleType === 'opinion')
    expect(all.length).toBeGreaterThan(opinions.length)

    const section = async (opinionOnly: boolean) => {
      const row = { category, layout: 'opinion', title: 'آراء الاختبار', opinionOnly, showSubcategories: false }
      const saved = await api('/globals/homepage?depth=0', admin, 'POST', {
        autoAddSections: false,
        // The same category keeps its news section.
        sections: [{ category, layout: 'cards' }, row],
      })
      expect(saved.status).toBe(200)
      const html = await (await fetch(`${BASE}/`)).text()
      expect(html).toContain('data-section-layout="cards"')
      return html.split('data-section-layout="opinion"')[1]?.split('</section>')[0] ?? ''
    }
    const stories = (html: string) => html.match(/class="(open|writer)-story"/g)?.length ?? 0

    const everything = await section(false)
    expect(everything).toContain('آراء الاختبار')
    expect(stories(everything)).toBe(Math.min(4, all.length))

    // Readers cannot open staff accounts, so the picture needs its own lookup.
    const [media] = (await api('/media?limit=1&depth=0', admin)).body.docs as Json[]
    const before = (await api(`/users/${opinion.author.id ?? opinion.author}?depth=0`, admin)).body
    try {
      await api(`/users/${before.id}`, admin, 'PATCH', { avatar: media.id })
      const html = await section(true)
      expect(stories(html)).toBe(Math.min(4, opinions.length))
      expect(html).toMatch(/رأي (<!-- -->)?<a[^>]*class="writer-name"/)
      expect(html).toMatch(/class="author-avatar[^>]*><img/)
      expect(html).toContain(before.bio || before.jobTitle)
    } finally {
      const restored = await api(`/users/${before.id}`, admin, 'PATCH', { avatar: before.avatar ?? null })
      expect(restored.status).toBe(200)
    }
  })

  it('opens the settings page for admins only', async () => {
    const forAdmin = await adminPage('/admin/settings', admin)
    expect(forAdmin.status).toBe(200)
    expect(await forAdmin.text()).toContain('cp-settings')

    const forAuthor = await adminPage('/admin/settings', await login('author.a@chatrixpress.local'))
    expect([302, 303, 307, 308]).toContain(forAuthor.status)
    expect(forAuthor.headers.get('location')).toContain('/admin/collections/articles')
  })
})
