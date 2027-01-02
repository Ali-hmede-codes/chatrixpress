/**
 * HTTP integration checks for the guest/author/admin boundaries found during
 * the backend review. Runs against a real app + seeded PostgreSQL database:
 *
 *   npm run seed
 *   npm run dev            # or npm run start after a build
 *   npm run test:int
 *
 * It is read-mostly and removes the one temporary draft it creates.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import sharp from 'sharp'

try {
  process.loadEnvFile('.env')
} catch {
  // .env is optional when variables are already exported by the shell.
}

const BASE = (process.env.TEST_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const PASSWORD = process.env.SEED_PASSWORD || 'ChatrixPress#2026'
const PREVIEW_SECRET = process.env.PREVIEW_SECRET || ''

type Json = Record<string, any>
type Auth = { token: string; cookie: string; user: { id: string | number; role: string } }

type ApiResponse = {
  status: number
  body: Json | null
  headers: Headers
  location: string | null
}

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  return headers.getSetCookie?.() ?? []
}

async function api(
  path: string,
  options: {
    method?: string
    token?: string
    cookie?: string
    body?: unknown
    headers?: Record<string, string>
  } = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) }
  if (options.token) headers.authorization = `JWT ${options.token}`
  if (options.cookie) headers.cookie = options.cookie
  if (options.body !== undefined) headers['content-type'] = 'application/json'

  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    redirect: 'manual',
  })
  let body: Json | null = null
  try {
    body = (await response.json()) as Json
  } catch {
    body = null
  }
  return {
    status: response.status,
    body,
    headers: response.headers,
    location: response.headers.get('location'),
  }
}

async function html(path: string, cookie?: string): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = {}
  if (cookie) {
    headers.cookie = cookie
    headers['sec-fetch-site'] = 'same-origin'
  }
  const response = await fetch(`${BASE}${path}`, { headers, redirect: 'manual' })
  return { status: response.status, text: await response.text() }
}

function mp4Bytes(size = 64): Buffer {
  const buffer = Buffer.alloc(Math.max(size, 32))
  buffer.writeUInt32BE(0x20, 0)
  buffer.write('ftyp', 4, 'ascii')
  buffer.write('isom', 8, 'ascii')
  return buffer
}

async function uploadVideo(
  token: string,
  filename: string,
  bytes: Buffer = mp4Bytes(),
): Promise<ApiResponse> {
  const form = new FormData()
  form.append('file', new Blob([new Uint8Array(bytes)], { type: 'video/mp4' }), filename)
  const response = await fetch(`${BASE}/api/videos`, {
    method: 'POST',
    headers: { authorization: `JWT ${token}` },
    body: form,
  })
  let body: Json | null = null
  try {
    body = (await response.json()) as Json
  } catch {
    body = null
  }
  return { status: response.status, body, headers: response.headers, location: null }
}

async function login(email: string): Promise<Auth> {
  const response = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  const body = (await response.json()) as Json
  if (!response.ok || !body.token) {
    throw new Error(`Login failed for ${email} with HTTP ${response.status}`)
  }
  return {
    token: body.token,
    cookie: setCookies(response)
      .map((value) => value.split(';')[0])
      .join('; '),
    user: body.user,
  }
}

function authorIdOf(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const record = value as { id?: unknown; value?: unknown }
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
    if (typeof record.value === 'string' || typeof record.value === 'number') return record.value
  }
  return null
}

/** What an article needs before it can be published. */
async function publishableFields(): Promise<Json> {
  const [media, categories] = await Promise.all([
    api('/api/media?limit=1&depth=0', { token: admin.token }),
    api('/api/categories?limit=1&depth=0', { token: admin.token }),
  ])
  return {
    coverImage: media.body?.docs?.[0]?.id,
    category: categories.body?.docs?.[0]?.id,
    content: {
      root: {
        type: 'root', format: '', indent: 0, version: 1, direction: 'rtl',
        children: [
          {
            type: 'paragraph', format: '', indent: 0, version: 1, direction: 'rtl',
            children: [
              { type: 'text', text: 'نص', detail: 0, format: 0, mode: 'normal', style: '', version: 1 },
            ],
          },
        ],
      },
    },
  }
}

const createdArticle = {
  id: null as string | number | null,
  title: '',
}
let admin: Auth
let authorA: Auth
let otherAuthorDraftId: string | number | null = null

beforeAll(async () => {
  const health = await fetch(`${BASE}/api/health`)
  if (!health.ok) {
    throw new Error(
      `Integration tests need a running app at ${BASE} with a migrated/seeded database (health ${health.status}).`,
    )
  }

  admin = await login('admin@chatrixpress.local')
  authorA = await login('author.a@chatrixpress.local')
  await login('author.b@chatrixpress.local')

  const drafts = await api('/api/articles?where[_status][equals]=draft&limit=100&depth=0', {
    token: admin.token,
  })
  const otherDraft = (drafts.body?.docs as Json[] | undefined)?.find(
    (doc) => String(authorIdOf(doc.author)) !== String(authorA.user.id),
  )
  if (otherDraft) {
    otherAuthorDraftId = otherDraft.id as string | number
  }

  createdArticle.title = `اختبار صلاحيات النشر ${Date.now()}`
  const created = await api('/api/articles', {
    method: 'POST',
    token: authorA.token,
    body: {
      title: createdArticle.title,
      excerpt: 'مسودة اختبار تلقائي لحماية صلاحيات الكاتب.',
      slug: `access-test-${Date.now()}`,
      articleType: 'news',
    },
  })
  if (created.status !== 201) {
    throw new Error(`Could not create the integration-test draft (HTTP ${created.status}).`)
  }
  createdArticle.id = created.body?.doc?.id as string | number
})

afterAll(async () => {
  if (createdArticle.id !== null) {
    await api(`/api/articles/${createdArticle.id}`, {
      method: 'DELETE',
      token: admin?.token,
    })
  }
})

describe('anonymous guest reads', () => {
  it('health check reports database reachability', async () => {
    const response = await api('/api/health')
    expect(response.status).toBe(200)
    expect(response.body?.ok).toBe(true)
  })

  it('only returns published articles, even when draft filters are supplied', async () => {
    const response = await api('/api/articles?where[_status][equals]=draft&limit=100&depth=0')
    expect(response.status).toBe(200)
    const docs = (response.body?.docs ?? []) as Json[]
    expect(docs.every((doc) => doc._status === 'published')).toBe(true)
  })

  it('denies every admin-only collection or write surface', async () => {
    for (const path of [
      '/api/users',
      '/api/redirects',
      '/api/form-submissions',
      '/api/articles/versions?limit=1',
    ]) {
      const response = await api(path)
      expect(response.status, path).toBe(403)
    }
    const createUser = await api('/api/users', {
      method: 'POST',
      body: {
        name: 'Guest',
        email: `guest-${Date.now()}@example.com`,
        password: 'Guest#1234567890',
        role: 'admin',
      },
    })
    expect(createUser.status).toBe(403)
  })

  it('keeps public globals, search endpoints, and the search index readable', async () => {
    expect((await api('/api/globals/feature-flags')).status).toBe(200)
    expect((await api('/api/globals/design-settings')).status).toBe(200)
    expect((await api('/api/site-search?q=%D8%A7%D9%82%D8%AA%D8%B5%D8%A7%D8%AF')).status).toBe(200)

    const index = await api('/api/search?limit=1&depth=0')
    expect(index.status).toBe(200)
    expect(Array.isArray(index.body?.docs)).toBe(true)
  })

  it('renders encoded Arabic article, category, and tag routes without redirect loops/404s', async () => {
    const articles = await api('/api/articles?limit=1&depth=0')
    const article = (articles.body?.docs as Json[] | undefined)?.[0]
    if (!article || article.id === undefined || typeof article.slug !== 'string') {
      throw new Error('Integration tests require at least one seeded published article.')
    }
    const articleUrl = `/article/${encodeURIComponent(String(article.id))}/${encodeURIComponent(String(article.slug))}`
    const articlePage = await html(articleUrl)
    expect(articlePage.status).toBe(200)

    // The number alone opens the article, and is the link that gets shared.
    const short = await fetch(`${BASE}/${article.id}`, { redirect: 'manual' })
    expect(short.status).toBe(308)
    expect(new URL(short.headers.get('location') ?? '', BASE).pathname).toBe(articleUrl)
    expect(articlePage.text).toMatch(new RegExp(`wa\\.me/\\?text=[^"]*%2F${article.id}"`))
    expect(articlePage.text).toMatch(new RegExp(`rel="canonical" href="[^"]*${articleUrl}"`))
    expect((await html(`/${createdArticle.id}`)).status).toBe(404)
    expect((await html('/99999999999999999999')).status).toBe(404)
    const numericPage = await api('/api/pages', {
      method: 'POST',
      token: admin.token,
      body: { title: 'صفحة', slug: '2026', _status: 'draft' },
    })
    expect(numericPage.status).toBe(400)

    const categories = await api('/api/categories?limit=1&depth=0')
    const category = (categories.body?.docs as Json[] | undefined)?.[0]
    if (category?.slug) {
      expect((await html(`/category/${encodeURIComponent(String(category.slug))}`)).status).toBe(200)
    }

    const tags = await api('/api/tags?limit=1&depth=0')
    const tag = (tags.body?.docs as Json[] | undefined)?.[0]
    if (tag?.slug) {
      expect((await html(`/tag/${encodeURIComponent(String(tag.slug))}`)).status).toBe(200)
    }
  })

  it('sends non-canonical article URL variants to the exact canonical path with 308', async () => {
    const articles = await api('/api/articles?limit=1&depth=0')
    const article = (articles.body?.docs as Json[] | undefined)?.[0]
    if (!article || article.id === undefined || typeof article.slug !== 'string') {
      throw new Error('Integration tests require at least one seeded published article.')
    }
    const canonical = `/article/${article.id}/${encodeURIComponent(String(article.slug))}`
    for (const variant of [
      `/article/0${article.id}/${encodeURIComponent(String(article.slug))}`,
      `/article/${article.id}/wrong-old-slug`,
      `/article/${article.id}`,
      `${canonical}/extra-segment`,
    ]) {
      const response = await fetch(`${BASE}${variant}`, { redirect: 'manual' })
      expect(response.status, variant).toBe(308)
      const location = response.headers.get('location')
      expect(location, variant).not.toBeNull()
      expect(new URL(location as string, BASE).pathname, variant).toBe(canonical)
    }
  })

  it('hides the temporary draft and future/unpublished API records from guests', async () => {
    expect(createdArticle.id).not.toBeNull()
    expect((await api(`/api/articles/${createdArticle.id}`)).status).toBe(404)
    expect((await html(`/article/${createdArticle.id}`)).status).toBe(404)
  })
})

describe('author permissions', () => {
  it('lists only the author’s own articles', async () => {
    const response = await api('/api/articles?limit=100&depth=0', { token: authorA.token })
    expect(response.status).toBe(200)
    const docs = (response.body?.docs ?? []) as Json[]
    expect(docs.length).toBeGreaterThan(0)
    expect(
      docs.every((doc) => String(authorIdOf(doc.author)) === String(authorA.user.id)),
    ).toBe(true)
  })

  it('cannot read another author’s draft or versions', async () => {
    if (otherAuthorDraftId === null) return
    expect((await api(`/api/articles/${otherAuthorDraftId}`, { token: authorA.token })).status).toBe(
      404,
    )
    expect((await api('/api/articles/versions?limit=1', { token: authorA.token })).status).toBe(403)
    expect((await api('/api/pages/versions?limit=1', { token: authorA.token })).status).toBe(403)
  })

  it('cannot publish, run jobs, change globals, or manage taxonomy', async () => {
    const publishAttempt = await api('/api/articles', {
      method: 'POST',
      token: authorA.token,
      body: {
        title: 'محاولة نشر من كاتب',
        _status: 'published',
      },
    })
    expect(publishAttempt.status).toBe(403)
    expect((await api('/api/payload-jobs/run', { token: authorA.token })).status).toBe(401)

    const flagAttempt = await api('/api/globals/feature-flags', {
      method: 'POST',
      token: authorA.token,
      body: { search: false },
    })
    expect(flagAttempt.status).toBe(403)

    const categoryAttempt = await api('/api/categories', {
      method: 'POST',
      token: authorA.token,
      body: { title: 'تصنيف غير مسموح' },
    })
    expect(categoryAttempt.status).toBe(403)
  })

  it('forces a newly created article to draft with the session author', async () => {
    const response = await api(`/api/articles/${createdArticle.id}`, { token: authorA.token })
    expect(response.status).toBe(200)
    expect(response.body?._status).toBe('draft')
    expect(String(authorIdOf(response.body?.author))).toBe(String(authorA.user.id))
  })

  it('validates and stores supported article video URLs', async () => {
    const invalid = await api(`/api/articles/${createdArticle.id}`, {
      method: 'PATCH',
      token: authorA.token,
      body: { videoUrl: 'http://cdn.example.com/video.mp4' },
    })
    expect(invalid.status).toBe(400)

    const valid = await api(`/api/articles/${createdArticle.id}`, {
      method: 'PATCH',
      token: authorA.token,
      body: {
        videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        videoTitle: 'فيديو تجريبي',
      },
    })
    expect(valid.status).toBe(200)
    expect(valid.body?.doc?.videoUrl).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    )

    const saved = await api(`/api/articles/${createdArticle.id}?draft=true`, {
      token: authorA.token,
    })
    expect(saved.body?.videoUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(saved.body?.videoTitle).toBe('فيديو تجريبي')
  })

  it('lets an author edit the SEO fields on their own draft', async () => {
    const updated = await api(`/api/articles/${createdArticle.id}`, {
      method: 'PATCH',
      token: authorA.token,
      body: {
        meta: {
          title: 'عنوان SEO من الكاتب',
          description: 'وصف SEO من الكاتب',
          keywords: 'كلمة الكاتب، كلمة ثانية',
        },
      },
    })
    expect(updated.status).toBe(200)
    expect(updated.body?.doc?.meta?.title).toBe('عنوان SEO من الكاتب')
    expect(updated.body?.doc?.meta?.description).toBe('وصف SEO من الكاتب')
    expect(updated.body?.doc?.meta?.keywords).toBe('كلمة الكاتب, كلمة ثانية')
    expect(updated.body?.doc?._status).toBe('draft')
  })

  it('cannot publish by update or delete its own article', async () => {
    const publishUpdate = await api(`/api/articles/${createdArticle.id}`, {
      method: 'PATCH',
      token: authorA.token,
      body: { _status: 'published' },
    })
    expect(publishUpdate.status).toBe(403)

    const stillDraft = await api(`/api/articles/${createdArticle.id}`, { token: authorA.token })
    expect(stillDraft.body?._status).toBe('draft')

    const deleteAttempt = await api(`/api/articles/${createdArticle.id}`, {
      method: 'DELETE',
      token: authorA.token,
    })
    expect(deleteAttempt.status).toBe(403)
  })

  it('keeps a long title as a draft and refuses to publish it, naming the box', async () => {
    const long = 'ا'.repeat(61)
    const path = `/api/articles/${createdArticle.id}`
    const save = (body: Json) =>
      api(`${path}?draft=${body._status !== 'published'}`, { method: 'PATCH', token: admin.token, body })
    const ready = await publishableFields()
    try {
      expect((await save({ ...ready, title: long })).status).toBe(200)
      const refused = await save({ _status: 'published' })
      expect(refused.status).toBe(400)
      expect(refused.body?.errors?.[0]?.data?.errors?.map((error: Json) => error.path)).toEqual(['title'])
      expect((await api(path, { token: admin.token })).body?._status).toBe('draft')
    } finally {
      await save({ title: createdArticle.title })
    }
  })

  it('publishes only its own articles, and only while the admin allows it', async () => {
    const allow = (authorsCanPublish: boolean) =>
      api('/api/globals/site-settings', { method: 'POST', token: admin.token, body: { authorsCanPublish } })
    const before = (await api('/api/globals/site-settings?depth=0')).body?.authorsCanPublish === true
    const ready = await publishableFields()
    const ids: (string | number)[] = []
    const create = async (token: string, body: Json) => {
      const created = await api('/api/articles', { method: 'POST', token, body })
      if (created.body?.doc?.id) ids.push(created.body.doc.id)
      return created
    }
    const patch = (id: string | number, body: Json, query = '') =>
      api(`/api/articles/${id}${query}`, { method: 'PATCH', token: authorA.token, body })
    const publicTitle = async (id: string | number) => (await api(`/api/articles/${id}`)).body?.title

    try {
      expect(
        (await api('/api/globals/site-settings', {
          method: 'POST',
          token: authorA.token,
          body: { authorsCanPublish: true },
        })).status,
      ).toBe(403)
      expect((await allow(true)).status).toBe(200)

      const live = await create(authorA.token, {
        ...ready,
        title: 'نشر مباشر من الكاتب',
        featured: true,
        breaking: true,
        _status: 'published',
      })
      expect(live.status).toBe(201)
      const id = live.body?.doc?.id as number
      expect(live.body?.doc?._status).toBe('published')
      expect(live.body?.doc?.featured).toBeFalsy()
      expect(live.body?.doc?.breaking).toBeFalsy()
      expect(String(authorIdOf(live.body?.doc?.author))).toBe(String(authorA.user.id))
      expect(await publicTitle(id)).toBe('نشر مباشر من الكاتب')

      expect((await patch(id, { title: 'مسودة لاحقة' }, '?draft=true')).status).toBe(200)
      expect(await publicTitle(id)).toBe('نشر مباشر من الكاتب')
      expect((await patch(id, { title: 'تعديل منشور', _status: 'published' })).status).toBe(200)
      expect(await publicTitle(id)).toBe('تعديل منشور')
      const noPhoto = await patch(id, { _status: 'published', coverImage: null })
      expect(noPhoto.status).toBe(400)
      // The error belongs to the photo box, so the form can show it there.
      expect(noPhoto.body?.errors?.[0]?.data?.errors?.map((error: Json) => error.path)).toEqual(['coverImage'])

      const draft = await create(authorA.token, { title: 'مسودة عادية' })
      expect(draft.body?.doc?._status).toBe('draft')

      const other = await create(admin.token, { ...ready, title: 'مقال المسؤول' })
      expect([403, 404]).toContain((await patch(other.body?.doc?.id, { _status: 'published' })).status)
      expect(
        (await api(`/api/articles/${id}`, { method: 'DELETE', token: authorA.token })).status,
      ).toBe(403)

      expect((await allow(false)).status).toBe(200)
      expect((await patch(id, { title: 'بعد الإيقاف', _status: 'published' })).status).toBe(403)
      expect((await patch(id, { title: 'بعد الإيقاف' })).status).toBe(200)
      expect((await patch(id, { _status: 'draft' })).status).toBe(200)
      expect(await publicTitle(id)).toBe('تعديل منشور')

      expect((await allow(true)).status).toBe(200)
      expect((await patch(id, { _status: 'draft' })).status).toBe(200)
      expect((await api(`/api/articles/${id}`)).status).toBe(404)
    } finally {
      await allow(before)
      for (const id of ids) await api(`/api/articles/${id}`, { method: 'DELETE', token: admin.token })
    }
  })

  it('can create a tag but cannot update or delete it', async () => {
    const title = `وسم اختبار ${Date.now()}`
    let tagId: string | number | null = null
    try {
      const created = await api('/api/tags', {
        method: 'POST',
        token: authorA.token,
        body: { title },
      })
      expect(created.status).toBe(201)
      tagId = created.body?.doc?.id as string | number
      expect(tagId).toBeDefined()
      expect(String(created.body?.doc?.key ?? '')).not.toBe('')
      expect(String(created.body?.doc?.slug ?? '')).not.toBe('')

      const update = await api(`/api/tags/${tagId}`, {
        method: 'PATCH',
        token: authorA.token,
        body: { title: `${title} معدل` },
      })
      expect(update.status).toBe(403)

      const deleteAttempt = await api(`/api/tags/${tagId}`, {
        method: 'DELETE',
        token: authorA.token,
      })
      expect(deleteAttempt.status).toBe(403)
    } finally {
      if (tagId !== null) {
        expect(
          (
            await api(`/api/tags/${tagId}`, {
              method: 'DELETE',
              token: admin.token,
            })
          ).status,
        ).toBe(200)
      }
    }
  })

  it('lets an author update their own public profile fields, but never role or another user', async () => {
    const ownPath = `/api/users/${authorA.user.id}`
    const originalResponse = await api(`${ownPath}?depth=0`, { token: authorA.token })
    expect(originalResponse.status).toBe(200)
    const original = (originalResponse.body ?? {}) as Json

    const stamp = Date.now()
    const nextName = `كاتب الملف ${stamp}`
    const nextTitle = 'مراسل التحقق'
    const nextBio = 'نبذة محدثة من اختبار الصلاحيات.'
    let uploadedAvatarId: string | number | null = null
    try {
      const avatarPng = await sharp({
        create: {
          width: 300,
          height: 300,
          channels: 3,
          background: { r: 31, g: 78, b: 95 },
        },
      })
        .png()
        .toBuffer()
      const avatarForm = new FormData()
      avatarForm.append(
        'file',
        new Blob([new Uint8Array(avatarPng)], { type: 'image/png' }),
        `author-avatar-${stamp}.png`,
      )
      avatarForm.append('_payload', JSON.stringify({ alt: 'صورة الملف الشخصي التجريبية' }))
      const avatarUpload = await fetch(`${BASE}/api/media`, {
        method: 'POST',
        headers: { authorization: `JWT ${authorA.token}` },
        body: avatarForm,
      })
      const avatarBody = (await avatarUpload.json()) as Json
      uploadedAvatarId = authorIdOf(avatarBody.doc?.id)
      expect(avatarUpload.status).toBe(201)
      expect(uploadedAvatarId).not.toBeNull()

      const updated = await api(ownPath, {
        method: 'PATCH',
        token: authorA.token,
        body: {
          name: nextName,
          jobTitle: nextTitle,
          bio: nextBio,
          avatar: uploadedAvatarId,
        },
      })
      expect(updated.status).toBe(200)
      const saved = (updated.body?.doc ?? updated.body) as Json
      expect(saved.jobTitle).toBe(nextTitle)
      expect(saved.bio).toBe(nextBio)
      expect(String(authorIdOf(saved.avatar))).toBe(String(uploadedAvatarId))

      const directory = await html('/authors')
      expect(directory.text).toContain(nextName)
      expect(directory.text).toContain(nextTitle)

      const otherUser = await api(`/api/users/${admin.user.id}`, {
        method: 'PATCH',
        token: authorA.token,
        body: { bio: 'محاولة غير مصرح بها' },
      })
      expect([403, 404]).toContain(otherUser.status)

      const roleAttempt = await api(ownPath, {
        method: 'PATCH',
        token: authorA.token,
        body: { role: 'admin' },
      })
      expect([200, 403]).toContain(roleAttempt.status)
      const afterRoleAttempt = await api(`${ownPath}?depth=0`, { token: authorA.token })
      expect(afterRoleAttempt.body?.role).toBe('author')
    } finally {
      const restored = await api(ownPath, {
        method: 'PATCH',
        token: admin.token,
        body: {
          name: original.name ?? '',
          jobTitle: original.jobTitle ?? null,
          bio: original.bio ?? null,
          avatar: authorIdOf(original.avatar),
        },
      })
      expect(restored.status).toBe(200)
      if (uploadedAvatarId !== null) {
        const deletedAvatar = await api(`/api/media/${uploadedAvatarId}`, {
          method: 'DELETE',
          token: admin.token,
        })
        expect([200, 404]).toContain(deletedAvatar.status)
      }
    }
  })

  it('previews only its own draft through authenticated draft mode', async () => {
    expect(PREVIEW_SECRET).not.toBe('')
    const entry = await fetch(
      `${BASE}/next/preview?secret=${encodeURIComponent(PREVIEW_SECRET)}&path=${encodeURIComponent(
        `/article/${createdArticle.id}`,
      )}`,
      {
        headers: { cookie: authorA.cookie, 'sec-fetch-site': 'same-origin' },
        redirect: 'manual',
      },
    )
    expect(entry.status).toBe(307)
    const previewCookies = setCookies(entry)
    expect(previewCookies.some((cookie) => cookie.startsWith('__prerender_bypass='))).toBe(true)
    expect(entry.headers.get('location')).toContain(`/article/${createdArticle.id}/`)

    const combinedCookie = previewCookies
      .map((cookie) => cookie.split(';')[0])
      .join('; ')
      .replace(/^/, '')
    const cookieJar = [authorA.cookie, combinedCookie].filter(Boolean).join('; ')
    const page = await html(
      new URL(entry.headers.get('location') as string, BASE).pathname,
      cookieJar,
    )
    expect(page.status).toBe(200)
    expect(page.text).toContain(createdArticle.title)
    expect(page.text).not.toContain('application/ld+json')
    expect(page.text).toContain('وضع المعاينة')

    if (otherAuthorDraftId !== null) {
      const other = await fetch(
        `${BASE}/next/preview?secret=${encodeURIComponent(PREVIEW_SECRET)}&path=${encodeURIComponent(
          `/article/${otherAuthorDraftId}`,
        )}`,
        {
          headers: { cookie: authorA.cookie, 'sec-fetch-site': 'same-origin' },
          redirect: 'manual',
        },
      )
      expect(other.status).toBe(403)
    }
  })
})

describe('admin permissions', () => {
  it('reads all users, articles, and the search collection/index', async () => {
    expect((await api('/api/users?limit=100', { token: admin.token })).status).toBe(200)
    expect((await api('/api/articles?limit=100&depth=0', { token: admin.token })).status).toBe(200)

    const index = await api('/api/search?limit=1&depth=0', { token: admin.token })
    expect(index.status).toBe(200)
    expect(Array.isArray(index.body?.docs)).toBe(true)
  })

  it('renders the light branded admin login and authenticated dashboard shell', async () => {
    const site = await api('/api/globals/site-settings?depth=0')
    const siteName = String(site.body?.siteName ?? '').trim()
    expect(siteName).not.toBe('')

    const loginPage = await html('/admin/login')
    expect(loginPage.status).toBe(200)
    expect(loginPage.text).toContain('data-theme="light"')
    expect(loginPage.text).toContain('admin-logo')
    expect(loginPage.text).toContain(siteName)
    expect(loginPage.text).not.toContain('admin-login-intro')
    expect(loginPage.text).not.toContain('admin-login-footer')
    expect(loginPage.text).not.toContain('أهلًا بعودتك')
    expect(/<title>([\s\S]*?)<\/title>/.exec(loginPage.text)?.[1]).toContain(siteName)

    const dashboard = await html('/admin', admin.cookie)
    expect(dashboard.status).toBe(200)
    expect(dashboard.text).toContain('data-theme="light"')
    expect(dashboard.text).toContain('cp-dashboard')
    expect(dashboard.text).toContain('cp-nav')
    expect(dashboard.text).toContain(siteName)
    expect(dashboard.text).toContain('أهلًا،')
    expect(dashboard.text).toContain('مدير التحرير')
    expect(dashboard.text).toContain('/admin/collections/articles/create')

    const siteSettingsPage = await html('/admin/globals/site-settings', admin.cookie)
    expect(siteSettingsPage.status).toBe(200)
    expect(siteSettingsPage.text).not.toContain('/admin/globals/site-settings/api')
    const articleEditPage = await html(`/admin/collections/articles/${createdArticle.id}`, admin.cookie)
    expect(articleEditPage.status).toBe(200)
    expect(articleEditPage.text).not.toContain(
      `/admin/collections/articles/${createdArticle.id}/api`,
    )

    const icon = await fetch(`${BASE}/admin-icons/upload.svg`)
    expect(icon.status).toBe(200)
    expect(icon.headers.get('content-type')).toContain('image/svg+xml')

    const authorDashboard = await fetch(`${BASE}/admin`, {
      headers: { cookie: authorA.cookie, 'sec-fetch-site': 'same-origin' },
      redirect: 'manual',
    })
    expect(authorDashboard.status).toBe(307)
    expect(authorDashboard.headers.get('location')).toBe('/admin/collections/articles')

    const authorArticles = await html('/admin/collections/articles', authorA.cookie)
    expect(authorArticles.status).toBe(200)
    expect(authorArticles.text).toContain('cp-nav')
    expect(authorArticles.text).toContain('nav-articles')
    expect(authorArticles.text).toContain('nav-global-breaking-news')
    expect(authorArticles.text).toContain('nav-users')
    expect(authorArticles.text).toContain('/admin/globals/breaking-news')
    expect(authorArticles.text).toContain(`/admin/collections/users/${authorA.user.id}`)
    expect(authorArticles.text).not.toContain('nav-media')
    expect(authorArticles.text).not.toContain('nav-categories')
    expect(authorArticles.text).not.toContain('nav-tags')
    expect(authorArticles.text).not.toContain('nav-global-homepage')
    expect(authorArticles.text).not.toContain('nav-global-design-settings')
    expect(authorArticles.text).not.toContain('nav-global-feature-flags')

    const authorCreate = await html('/admin/collections/articles/create', authorA.cookie)
    expect(authorCreate.status).toBe(200)

    const authorBreaking = await html('/admin/globals/breaking-news', authorA.cookie)
    expect(authorBreaking.status).toBe(200)
    expect(authorBreaking.text).toContain('cp-breaking-quick-add')

    const authorProfile = await html(
      `/admin/collections/users/${authorA.user.id}`,
      authorA.cookie,
    )
    expect(authorProfile.status).toBe(200)
    expect(authorProfile.text).toContain('الملف الشخصي')

    const authorOtherProfile = await fetch(
      `${BASE}/admin/collections/users/${admin.user.id}`,
      {
        headers: { cookie: authorA.cookie, 'sec-fetch-site': 'same-origin' },
        redirect: 'manual',
      },
    )
    expect(authorOtherProfile.status).toBe(307)
    expect(authorOtherProfile.headers.get('location')).toBe('/admin/collections/articles')

    const authorMedia = await fetch(`${BASE}/admin/collections/media`, {
      headers: { cookie: authorA.cookie, 'sec-fetch-site': 'same-origin' },
      redirect: 'manual',
    })
    expect(authorMedia.status).toBe(307)
    expect(authorMedia.headers.get('location')).toBe('/admin/collections/articles')

    const authorSettings = await fetch(`${BASE}/admin/globals/feature-flags`, {
      headers: { cookie: authorA.cookie, 'sec-fetch-site': 'same-origin' },
      redirect: 'manual',
    })
    expect(authorSettings.status).toBe(307)
    expect(authorSettings.headers.get('location')).toBe('/admin/collections/articles')
  })

  it('is allowed to run jobs while the author is not', async () => {
    expect((await api('/api/payload-jobs/run', { token: admin.token })).status).toBe(200)
  })

  it('previews another author’s draft', async () => {
    if (otherAuthorDraftId === null) return
    const entry = await fetch(
      `${BASE}/next/preview?secret=${encodeURIComponent(PREVIEW_SECRET)}&path=${encodeURIComponent(
        `/article/${otherAuthorDraftId}`,
      )}`,
      {
        headers: { cookie: admin.cookie, 'sec-fetch-site': 'same-origin' },
        redirect: 'manual',
      },
    )
    expect(entry.status).toBe(307)
  })

  it('duplicates a published article as an unflagged draft and can delete it', async () => {
    const articles = await api('/api/articles?limit=1&where[_status][equals]=published&depth=0', {
      token: admin.token,
    })
    const original = (articles.body?.docs as Json[] | undefined)?.[0]
    if (!original) return

    const duplicate = await api(`/api/articles/${original.id}/duplicate`, {
      method: 'POST',
      token: admin.token,
      body: {},
    })
    expect(duplicate.status).toBe(200)
    const doc = duplicate.body?.doc as Json | undefined
    expect(doc?._status).toBe('draft')
    expect(doc?.featured).toBe(false)
    expect(doc?.breaking).toBe(false)
    expect(doc?.trending).toBe(false)
    expect(doc?.trendingUntil ?? null).toBeNull()
    expect(doc?.publishedAt ?? null).toBeNull()
    expect(Array.isArray(doc?.relatedArticles) ? doc.relatedArticles.length : 0).toBe(0)
    expect(String(doc?.title)).toMatch(/ - نسخة$/)
    expect(doc?.slug).not.toBe(original.slug)
    expect(String(authorIdOf(doc?.author))).toBe(String(admin.user.id))

    if (doc?.id !== undefined) {
      expect(
        (
          await api(`/api/articles/${doc.id}`, {
            method: 'DELETE',
            token: admin.token,
          })
        ).status,
      ).toBe(200)
    }
  })
})

describe('header logo display', () => {
  it('lets an admin hide the site name and choose a logo aspect ratio', async () => {
    const response = await api('/api/globals/header?depth=0')
    expect(response.status).toBe(200)
    const original = (response.body ?? {}) as Json
    const mediaRes = await api('/api/media?limit=20&depth=0&sort=id')
    const mediaDocs = (mediaRes.body?.docs as Json[] | undefined) ?? []
    const logo = mediaDocs.find(
      (media) =>
        Number(media.width) > 0 &&
        Number(media.height) > 0 &&
        Number(media.width) !== Number(media.height),
    )
    if (!logo) throw new Error('Integration tests require a non-square seeded media image.')

    const editable = {
      logo: original.logo ?? null,
      showSiteName: original.showSiteName ?? true,
      logoAspectRatio: original.logoAspectRatio ?? 'original',
      showCategories: original.showCategories ?? true,
      categoriesPosition: original.categoriesPosition ?? 'after',
      navItems: original.navItems ?? [],
      showSearch: original.showSearch ?? true,
    }

    try {
      const update = await api('/api/globals/header', {
        method: 'POST',
        token: admin.token,
        body: {
          ...editable,
          logo: logo.id,
          showSiteName: false,
          logoAspectRatio: '16:9',
        },
      })
      expect(update.status).toBe(200)

      const persisted = await api('/api/globals/header?depth=0')
      expect(persisted.body?.showSiteName).toBe(false)
      expect(persisted.body?.logoAspectRatio).toBe('16:9')
      expect(String(authorIdOf(persisted.body?.logo))).toBe(String(logo.id))

      const page = await html('/')
      expect(page.status).toBe(200)
      expect(page.text).toContain('class="site-brand-logo"')
      expect(page.text).toContain('data-logo-ratio="16:9"')
      expect(page.text).not.toContain('class="site-brand-name"')

      for (const ratio of ['1:1', '4:3', 'original']) {
        const ratioUpdate = await api('/api/globals/header', {
          method: 'POST',
          token: admin.token,
          body: { ...editable, logo: logo.id, showSiteName: false, logoAspectRatio: ratio },
        })
        expect(ratioUpdate.status, ratio).toBe(200)
        const ratioPage = await html('/')
        expect(ratioPage.text, ratio).toContain(`data-logo-ratio="${ratio}"`)
      }
    } finally {
      const restore = await api('/api/globals/header', {
        method: 'POST',
        token: admin.token,
        body: editable,
      })
      expect(restore.status).toBe(200)
    }

    const restored = await api('/api/globals/header?depth=0')
    expect(restored.body?.showSiteName).toBe(editable.showSiteName)
    expect(restored.body?.logoAspectRatio).toBe(editable.logoAspectRatio)
  })
})

describe('article inline images', () => {
  it('renders two inline upload nodes inside one published article', async () => {
    const mediaRes = await api('/api/media?limit=2&depth=0&sort=id')
    const mediaDocs = (mediaRes.body?.docs ?? []) as Json[]
    if (mediaDocs.length < 2) {
      throw new Error('Integration tests require at least two seeded media documents.')
    }
    const categories = await api('/api/categories?limit=1&depth=0')
    const category = (categories.body?.docs as Json[] | undefined)?.[0]
    if (!category?.id) throw new Error('Integration tests require a seeded category.')

    const stamp = Date.now()
    const title = `اختبار صورتين داخل المقال ${stamp}`
    const slug = `inline-images-test-${stamp}`
    let articleId: string | number | null = null
    try {
      const created = await api('/api/articles', {
        method: 'POST',
        token: admin.token,
        body: {
          title,
          slug,
          excerpt: 'اختبار إدراج أكثر من صورة داخل نص المقال.',
          category: category.id,
          coverImage: mediaDocs[0].id,
          articleType: 'news',
          _status: 'published',
          content: {
            root: {
              type: 'root',
              format: '',
              indent: 0,
              version: 1,
              direction: 'rtl',
              children: [
                {
                  type: 'paragraph',
                  format: '',
                  indent: 0,
                  version: 1,
                  direction: 'rtl',
                  textFormat: 0,
                  textStyle: '',
                  children: [
                    {
                      type: 'text',
                      detail: 0,
                      format: 0,
                      mode: 'normal',
                      style: '',
                      text: 'فقرة اختبار قبل الصورتين.',
                      version: 1,
                    },
                  ],
                },
                {
                  type: 'upload',
                  version: 1,
                  relationTo: 'media',
                  value: mediaDocs[0].id,
                  fields: {},
                  format: '',
                  id: 'integration-inline-image-1',
                },
                {
                  type: 'upload',
                  version: 1,
                  relationTo: 'media',
                  value: mediaDocs[1].id,
                  fields: {},
                  format: '',
                  id: 'integration-inline-image-2',
                },
              ],
            },
          },
        },
      })
      expect(created.status).toBe(201)
      articleId = created.body?.doc?.id as string | number
      expect(articleId).toBeDefined()

      const page = await html(
        `/article/${articleId}/${encodeURIComponent(slug)}`,
      )
      expect(page.status).toBe(200)
      expect((page.text.match(/<figure/g) ?? []).length).toBeGreaterThanOrEqual(3)
      for (const media of mediaDocs) {
        expect(page.text).toContain(String(media.alt))
      }
    } finally {
      if (articleId !== null) {
        await api(`/api/articles/${articleId}`, {
          method: 'DELETE',
          token: admin.token,
        })
      }
    }
  })
})

describe('article inline video blocks', () => {
  it('publishes a validated video embed inside the body and rejects bad URLs', async () => {
    const mediaRes = await api('/api/media?limit=1&depth=0&sort=id')
    const media = (mediaRes.body?.docs as Json[] | undefined)?.[0]
    const categories = await api('/api/categories?limit=1&depth=0')
    const category = (categories.body?.docs as Json[] | undefined)?.[0]
    if (!media?.id || !category?.id) {
      throw new Error('Integration tests require seeded media and a category.')
    }

    const stamp = Date.now()
    const title = `اختبار فيديو داخل المقال ${stamp}`
    const slug = `inline-video-test-${stamp}`
    let articleId: string | number | null = null
    try {
      const created = await api('/api/articles', {
        method: 'POST',
        token: admin.token,
        body: {
          title,
          slug,
          excerpt: 'اختبار إدراج مشغّل فيديو داخل نص المقال.',
          category: category.id,
          coverImage: media.id,
          articleType: 'news',
          _status: 'published',
          content: {
            root: {
              type: 'root',
              format: '',
              indent: 0,
              version: 1,
              direction: 'rtl',
              children: [
                {
                  type: 'paragraph',
                  format: '',
                  indent: 0,
                  version: 1,
                  direction: 'rtl',
                  textFormat: 0,
                  textStyle: '',
                  children: [
                    {
                      type: 'text',
                      detail: 0,
                      format: 0,
                      mode: 'normal',
                      style: '',
                      text: 'فقرة قبل مشغل الفيديو.',
                      version: 1,
                    },
                  ],
                },
                {
                  type: 'block',
                  format: '',
                  version: 2,
                  fields: {
                    id: 'integration-video-block-1',
                    blockName: '',
                    blockType: 'videoEmbed',
                    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                    title: 'فيديو داخل الخبر',
                    caption: 'تعليق فيديو تجريبي',
                  },
                },
              ],
            },
          },
        },
      })
      expect(created.status).toBe(201)
      articleId = created.body?.doc?.id as string | number
      expect(articleId).toBeDefined()

      const page = await html(`/article/${articleId}/${encodeURIComponent(slug)}`)
      expect(page.status).toBe(200)
      expect(page.text).toContain('article-inline-video')
      expect(page.text).toContain('فيديو داخل الخبر')
      expect(page.text).toContain('تعليق فيديو تجريبي')
      expect(page.text).not.toMatch(
        /<iframe[^>]+(?:youtube-nocookie\.com|player\.vimeo\.com)/,
      )
    } finally {
      if (articleId !== null) {
        await api(`/api/articles/${articleId}`, {
          method: 'DELETE',
          token: admin.token,
        })
      }
    }

    const invalid = await api('/api/articles', {
      method: 'POST',
      token: admin.token,
      body: {
        title: `فيديو غير صالح ${stamp}`,
        slug: `invalid-video-test-${stamp}`,
        excerpt: 'اختبار رفض رابط الفيديو غير المدعوم.',
        content: {
          root: {
            type: 'root',
            format: '',
            indent: 0,
            version: 1,
            direction: 'rtl',
            children: [
              {
                type: 'block',
                format: '',
                version: 2,
                fields: {
                  id: 'integration-invalid-video',
                  blockName: '',
                  blockType: 'videoEmbed',
                  url: 'http://cdn.example.com/not-allowed.mp4',
                },
              },
            ],
          },
        },
      },
    })
    expect(invalid.status).toBe(400)
    expect(JSON.stringify(invalid.body)).toContain('رابط الفيديو')
  })
})

describe('automatic article SEO metadata', () => {
  it('fills SEO fields from article content, syncs them, and keeps custom overrides', async () => {
    const mediaRes = await api('/api/media?limit=1&depth=0&sort=id')
    const media = (mediaRes.body?.docs as Json[] | undefined)?.[0]
    const tagsRes = await api('/api/tags?limit=1&depth=0')
    const tag = (tagsRes.body?.docs as Json[] | undefined)?.[0]
    if (!media?.id || !tag?.id) {
      throw new Error('Integration tests require seeded media and a tag.')
    }

    const stamp = Date.now()
    const slug = `seo-auto-test-${stamp}`
    let title = `اختبار SEO التلقائي ${stamp}`
    const excerpt = 'ملخص اختبار SEO التلقائي الذي يشرح توليد الحقول تلقائيًا.'
    let articleId: string | number | null = null
    try {
      const created = await api('/api/articles', {
        method: 'POST',
        token: admin.token,
        body: {
          title,
          slug,
          excerpt,
          tags: [tag.id],
          coverImage: media.id,
        },
      })
      expect(created.status).toBe(201)
      articleId = created.body?.doc?.id as string | number
      expect(articleId).toBeDefined()
      expect(created.body?.doc?.meta?.title).toBe(title)
      expect(created.body?.doc?.meta?.description).toBe(excerpt)
      expect(created.body?.doc?.meta?.keywords).toContain(String(tag.title))
      expect(String(authorIdOf(created.body?.doc?.meta?.image))).toBe(String(media.id))

      title = `${title} المحدث`
      const synced = await api(`/api/articles/${articleId}`, {
        method: 'PATCH',
        token: admin.token,
        body: { title },
      })
      expect(synced.status).toBe(200)
      expect(synced.body?.doc?.meta?.title).toBe(title)

      const custom = await api(`/api/articles/${articleId}`, {
        method: 'PATCH',
        token: admin.token,
        body: {
          meta: {
            title: 'عنوان SEO مخصص',
            description: 'وصف SEO مخصص',
            keywords: 'كلمة أولى، كلمة ثانية',
          },
        },
      })
      expect(custom.status).toBe(200)
      expect(custom.body?.doc?.meta?.title).toBe('عنوان SEO مخصص')
      expect(custom.body?.doc?.meta?.description).toBe('وصف SEO مخصص')
      expect(custom.body?.doc?.meta?.keywords).toBe('كلمة أولى, كلمة ثانية')

      const laterTitle = `${title} مرة أخرى`
      const preserved = await api(`/api/articles/${articleId}`, {
        method: 'PATCH',
        token: admin.token,
        body: { title: laterTitle },
      })
      expect(preserved.status).toBe(200)
      expect(preserved.body?.doc?.meta?.title).toBe('عنوان SEO مخصص')
      expect(preserved.body?.doc?.meta?.keywords).toBe('كلمة أولى, كلمة ثانية')

      const cleared = await api(`/api/articles/${articleId}`, {
        method: 'PATCH',
        token: admin.token,
        body: {
          meta: { title: '', description: '', keywords: '', image: null },
        },
      })
      expect(cleared.status).toBe(200)
      expect(cleared.body?.doc?.meta?.title).toBe(laterTitle)
      expect(cleared.body?.doc?.meta?.description).toBe(excerpt)
      expect(cleared.body?.doc?.meta?.keywords).toContain(String(tag.title))
      expect(String(authorIdOf(cleared.body?.doc?.meta?.image))).toBe(String(media.id))
    } finally {
      if (articleId !== null) {
        await api(`/api/articles/${articleId}`, {
          method: 'DELETE',
          token: admin.token,
        })
      }
    }
  })
})

describe('editorial homepage', () => {
  it('keeps the classic ticker hero and أخبار أخرى as an option', async () => {
    const originalResponse = await api('/api/globals/homepage?depth=0')
    expect(originalResponse.status).toBe(200)
    const original = originalResponse.body as Json
    expect(original).not.toHaveProperty('mainStory')
    expect(original).not.toHaveProperty('secondaryStories')
    const originalBreakingResponse = await api('/api/globals/breaking-news?depth=0')
    expect(originalBreakingResponse.status).toBe(200)
    const originalBreakingItems =
      (originalBreakingResponse.body?.items as Json[] | undefined) ?? []
    const testBreakingHeadline = `عاجل اختبار كلاسيكي ${Date.now()}`
    try {
      const breakingUpdate = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: {
          items: [...originalBreakingItems, { headline: testBreakingHeadline }],
        },
      })
      expect(breakingUpdate.status).toBe(200)

      const update = await api('/api/globals/homepage', {
        method: 'POST',
        token: admin.token,
        body: {
          showBreaking: original.showBreaking,
          topLayout: 'classic',
          showTrending: original.showTrending,
          trendingStories: original.trendingStories,
          sections: original.sections,
        },
      })
      expect(update.status).toBe(200)

      const page = await html('/')
      expect(page.status).toBe(200)
      expect(page.text).toContain('class="news-ticker-bar"')
      expect(page.text).toContain('news-ticker-bar-track')
      expect(page.text).not.toContain('news-ticker-bar-toggle')
      expect(page.text).toContain('news-ticker-rail')
      expect(page.text).toContain('class="home-top"')
      expect(page.text).toContain('home-secondary')
      expect(page.text).toContain('class="news-ticker news-ticker-rail"')
      expect(page.text).toContain('على مدار الساعة')
      expect(page.text).toContain('آخر الأخبار العاجلة')
      expect(page.text).toContain('أخبار أخرى')
      expect(page.text).toContain('رائج الآن')
      expect(page.text).toContain('news-ticker-flag')
      expect(page.text).toContain(testBreakingHeadline)
      expect(page.text).toContain('social-links-header')
      expect(page.text).toContain('aria-label="X (يفتح في تبويب جديد)"')
      expect(page.text).toContain('كتّاب المنصة')
      expect(page.text).toContain('href="/author/')
      expect(page.text).not.toContain('breaking-board')
    } finally {
      const restore = await api('/api/globals/homepage', {
        method: 'POST',
        token: admin.token,
        body: {
          showBreaking: original.showBreaking,
          topLayout: original.topLayout ?? 'leadListCards',
          showTrending: original.showTrending,
          trendingStories: original.trendingStories,
          sections: original.sections,
        },
      })
      expect(restore.status).toBe(200)
      const restoreBreaking = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: originalBreakingItems },
      })
      expect(restoreBreaking.status).toBe(200)
    }
  })

  it('renders the open story designs and restores the original sections', async () => {
    const originalResponse = await api('/api/globals/homepage?depth=0')
    expect(originalResponse.status).toBe(200)
    const original = originalResponse.body as Json
    const layouts = [
      'storyCards',
      'storySlider',
      'cardSlider',
      'specialFile',
      'opinion',
      'storyRows',
      'longReads',
      'videoStage',
      'numberedList',
      'newsGrid',
    ]
    try {
      // The homepage shows eight sections at most, so the ten take two rounds.
      let text = ''
      for (const round of [layouts.slice(0, 5), layouts.slice(5)]) {
        const update = await api('/api/globals/homepage', {
          method: 'POST',
          token: admin.token,
          body: { sections: round.map((layout) => ({ category: 1, layout, limit: 2 })) },
        })
        expect(update.status).toBe(200)
        const page = await html('/')
        expect(page.status).toBe(200)
        text += page.text
      }
      for (const layout of layouts) {
        expect(text.includes(`data-section-layout="${layout}"`), layout).toBe(true)
      }
      for (const markup of [
        'class="open-story"',
        'class="card-slider-rail"',
        'class="open-story-writer"',
        'section-band-dark',
        'numbered-list',
        'class="news-grid"',
      ]) {
        expect(text.includes(markup), markup).toBe(true)
      }
    } finally {
      const restore = await api('/api/globals/homepage', {
        method: 'POST',
        token: admin.token,
        body: { sections: original.sections },
      })
      expect(restore.status).toBe(200)
    }
  })

  it('renders all six selectable homepage section designs and restores the original layout', async () => {
    const originalResponse = await api('/api/globals/homepage?depth=0')
    expect(originalResponse.status).toBe(200)
    const original = originalResponse.body as Json
    const originalLayouts = ((original.sections as Json[] | undefined) ?? []).map(
      (section) => section.layout,
    )
    const editable = {
      showBreaking: original.showBreaking,
      topLayout: original.topLayout,
      showTrending: original.showTrending,
      trendingStories: original.trendingStories,
      sections: original.sections,
    }
    const articleResponse = await api(
      '/api/articles?limit=1&depth=0&sort=-publishedAt&where[category][equals]=2',
    )
    const videoArticle = (articleResponse.body?.docs as Json[] | undefined)?.[0]
    const originalVideoUrl =
      typeof videoArticle?.videoUrl === 'string' ? videoArticle.videoUrl : null

    try {
      if (videoArticle) {
        const patch = await api(`/api/articles/${videoArticle.id}`, {
          method: 'PATCH',
          token: admin.token,
          body: { videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
        })
        expect(patch.status).toBe(200)
      }

      const update = await api('/api/globals/homepage', {
        method: 'POST',
        token: admin.token,
        body: {
          ...editable,
          topLayout: 'leadListCards',
          sections: [
            { category: 1, layout: 'featureListCards', limit: 2 },
            { category: 1, layout: 'mixedMedia', limit: 2 },
            {
              category: 1,
              layout: 'pressPanels',
              limit: 2,
              sideCategoryOne: 1,
              sideCategoryTwo: 4,
            },
            { category: 2, layout: 'videoMosaic', limit: 2 },
            { category: 2, layout: 'documentary', limit: 2 },
            { category: 2, layout: 'podcastCarousel', limit: 2 },
          ],
        },
      })
      expect(update.status).toBe(200)

      const page = await html('/')
      expect(page.status).toBe(200)
      for (const layout of [
        'featureListCards',
        'mixedMedia',
        'pressPanels',
        'videoMosaic',
        'documentary',
        'podcastCarousel',
      ]) {
        expect(page.text).toContain(`data-section-layout="${layout}"`)
      }
      expect(page.text).toContain('layout-feature-list-cards')
      expect(page.text).toContain('data-home-top-layout="leadListCards"')
      expect(page.text).toContain('home-top-reference')
      expect(page.text).toContain('home-top-shell')
      expect(page.text).toContain('home-top-shell-side')
      expect(page.text).toContain('layout-mixed-bottom')
      expect(page.text).toContain('layout-press-sides')
      expect((page.text.match(/class="layout-press-panel"/g) ?? []).length).toBe(2)
      expect(page.text).toContain('layout-video-mosaic-grid')
      expect(page.text).toContain('layout-documentary-grid')
      expect(page.text).toContain('podcast-stage')
      // Subcategory chips switch the section in place instead of navigating.
      const chips =
        page.text.match(/<(?:a|button|span)\b[^>]*class="section-chip[^>]*>.*?<\/(?:a|button|span)>/g) ?? []
      const subcategoryChips = chips.filter((chip) => chip.includes('>سياسة<') && !chip.includes('aria-current'))
      expect(subcategoryChips.length).toBe(3)
      expect(subcategoryChips.every((chip) => chip.startsWith('<button'))).toBe(true)
      expect(page.text).toContain('podcast-card-active')
      expect((page.text.match(/class="podcast-card-link"/g) ?? []).length).toBeGreaterThanOrEqual(3)
      if (videoArticle) {
        expect(page.text).toContain('media-play')
        expect(page.text).not.toContain('video-lightbox')
      }
    } finally {
      if (videoArticle) {
        const restoreArticle = await api(`/api/articles/${videoArticle.id}`, {
          method: 'PATCH',
          token: admin.token,
          body: { videoUrl: originalVideoUrl },
        })
        expect(restoreArticle.status).toBe(200)
      }
      const restore = await api('/api/globals/homepage', {
        method: 'POST',
        token: admin.token,
        body: editable,
      })
      expect(restore.status).toBe(200)
    }

    const restored = await api('/api/globals/homepage?depth=0')
    expect(restored.status).toBe(200)
    const sections = restored.body?.sections as Json[] | undefined
    expect(sections?.map((section) => section.layout)).toEqual(originalLayouts)
  })
})

describe('manual breaking headlines', () => {
  it('uses the same non-article headline list for the breaking bar and ticker', async () => {
    const breakingResponse = await api('/api/globals/breaking-news?depth=0')
    expect(breakingResponse.status).toBe(200)
    const oldTickerPage = await api('/api/globals/news-ticker?depth=0')
    expect(oldTickerPage.status).toBe(404)
    const originalBreaking = (breakingResponse.body?.items as Json[] | undefined) ?? []
    const { topLayout } = (await api('/api/globals/homepage?depth=0')).body as Json
    const saveLayout = (value: unknown) =>
      api('/api/globals/homepage', {
        method: 'POST',
        token: admin.token,
        body: { topLayout: value },
      })
    const stamp = Date.now()
    const linkedHeadline = `اختبار على مدار الساعة ${stamp}`
    const plainHeadline = `عنوان بدون رابط ${stamp}`
    const expiredHeadline = `عنوان منتهي ${stamp}`
    const expiredAt = new Date(stamp - 25 * 60 * 60 * 1000).toISOString()

    try {
      const authorUpdate = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: authorA.token,
        body: { items: [{ headline: 'محاولة كاتب' }] },
      })
      expect(authorUpdate.status).toBe(200)

      const invalid = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: [{ headline: 'رابط غير آمن', url: 'javascript:alert(1)' }] },
      })
      expect(invalid.status).toBe(400)

      const breakingUpdate = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: {
          items: [
            { headline: linkedHeadline, url: '/trending' },
            { headline: plainHeadline },
            { headline: expiredHeadline, addedAt: expiredAt },
          ],
        },
      })
      expect(breakingUpdate.status).toBe(200)
      expect((await saveLayout('leadListCards')).status).toBe(200)

      const page = await html('/')
      expect(page.status).toBe(200)
      expect(page.text).toContain('news-ticker-rail')
      expect(page.text).toContain('news-ticker-link-static')
      expect(page.text).toContain('news-ticker-bar-urgent')
      expect(page.text).toContain('news-ticker-flag')
      expect(page.text).toContain(linkedHeadline)
      expect(page.text).toContain(plainHeadline)
      expect(page.text).not.toContain(expiredHeadline)
    } finally {
      expect((await saveLayout(topLayout)).status).toBe(200)
      const restoreBreaking = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: originalBreaking },
      })
      expect(restoreBreaking.status).toBe(200)
    }
  })

  it('shows على مدار الساعة between two side columns in the three-column top', async () => {
    const saved = (await api('/api/globals/homepage?depth=0')).body as Json
    const original = Object.fromEntries(
      Object.entries(saved).filter(([key]) => key.startsWith('ticker') || key === 'topLayout'),
    )
    const originalBreaking = (await api('/api/globals/breaking-news?depth=0')).body
      ?.items as Json[]
    const headline = `عاجل للوسط ${Date.now()}`
    const save = (body: Json) =>
      api('/api/globals/homepage', { method: 'POST', token: admin.token, body })
    const top = async () =>
      (await html('/')).text.match(/<section class="top-columns.*?(?=<\/main>)/s)?.[0] ?? ''

    try {
      await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: [{ headline }] },
      })
      expect(
        (
          await save({
            topLayout: 'threeColumns',
            tickerEnabled: true,
            tickerTitle: 'لحظة بلحظة',
            tickerSource: 'both',
            tickerOrder: 'breakingFirst',
            tickerLimit: 4,
            tickerHighlightBreaking: true,
          })
        ).status,
      ).toBe(200)
      const shown = await top()
      expect(shown).toContain('data-home-top-layout="threeColumns"')
      expect(shown).toContain('لحظة بلحظة')
      const breaking = shown.match(/<section class="breaking-now".*?<\/section>/s)?.[0]
      expect(breaking).toContain('عاجل')
      expect(breaking).toMatch(new RegExp(`class="is-highlighted">.*${headline}`, 's'))
      // A new headline says how long ago it came, not only the hour.
      expect(breaking).toContain('>الآن</time>')
      expect(shown.split('class="top-clock-list"')[1]).not.toContain(headline)
      // Every story has one title link, and no story appears twice.
      const links = [...shown.matchAll(/class="top-story-title"><a [^>]*href="([^"]+)"/g)].map(
        (match) => match[1],
      )
      expect(links.length).toBeGreaterThan(3)
      expect(new Set(links).size).toBe(links.length)

      // Without the box the middle column carries on with plain news.
      await save({ tickerEnabled: false })
      const plain = await top()
      expect(plain).not.toContain('top-clock-heading')
      expect(plain).not.toContain('breaking-now')
      expect(plain).not.toContain(headline)
      expect(plain).toContain('top-clock-list')
    } finally {
      expect((await save(original)).status).toBe(200)
      await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: originalBreaking },
      })
    }
  })

  it('applies the على مدار الساعة settings on the homepage', async () => {
    const saved = (await api('/api/globals/homepage?depth=0')).body as Json
    const original = Object.fromEntries(
      Object.entries(saved).filter(([key]) => key.startsWith('ticker') || key === 'topLayout'),
    )
    const originalBreaking = (await api('/api/globals/breaking-news?depth=0')).body
      ?.items as Json[]
    const headline = `عاجل للشريط ${Date.now()}`
    const save = (body: Json, token = admin.token) =>
      api('/api/globals/homepage', { method: 'POST', token, body })
    const box = async () =>
      (await html('/')).text.match(/<section class="news-ticker news-ticker-rail".*?<\/section>/s)?.[0]

    try {
      await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: [{ headline }] },
      })
      expect(
        (
          await save({
            topLayout: 'leadListCards',
            tickerEnabled: true,
            tickerTitle: 'لحظة بلحظة',
            tickerStyle: 'box',
            tickerSource: 'both',
            tickerOrder: 'breakingFirst',
            tickerLimit: 3,
            tickerHighlightBreaking: true,
            tickerShowTime: true,
          })
        ).status,
      ).toBe(200)
      const shown = await box()
      expect(shown).toContain('data-ticker-style="box"')
      expect(shown).toContain('لحظة بلحظة')
      expect(shown?.match(/<li /g)).toHaveLength(3)
      expect(shown?.match(/<li .*?<\/li>/s)?.[0]).toContain(headline)
      expect(shown?.match(/<li .*?<\/li>/s)?.[0]).toContain('<time')
      expect(shown).toContain('is-highlighted')

      await save({ tickerHighlightBreaking: false, tickerShowTime: false })
      const plain = await box()
      expect(plain).not.toContain('is-highlighted')
      expect(plain).not.toContain('<time')

      expect((await save({ tickerLimit: 50 })).status).toBe(400)
      expect((await save({ tickerEnabled: false }, authorA.token)).status).toBe(403)

      await save({ tickerEnabled: false })
      expect(await box()).toBeUndefined()
    } finally {
      expect((await save(original)).status).toBe(200)
      await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: originalBreaking },
      })
    }
  })

  it('hides only the top آخر الأخبار bar when its switch is off', async () => {
    const saved = (await api('/api/globals/homepage?depth=0')).body as Json
    const save = (body: Json, token = admin.token) =>
      api('/api/globals/homepage', { method: 'POST', token, body })
    const topBar = 'class="news-ticker-bar"'
    const sideBox = 'class="news-ticker news-ticker-rail"'
    try {
      const on = {
        topLayout: 'leadListCards',
        topBarEnabled: true,
        topBarSource: 'both',
        tickerEnabled: true,
        tickerSource: 'both',
      }
      expect((await save(on)).status).toBe(200)
      const shown = (await html('/')).text
      expect(shown).toContain(topBar)
      expect(shown).toContain(sideBox)

      expect((await save({ topBarEnabled: false }, authorA.token)).status).toBe(403)
      expect((await save({ topBarEnabled: false })).status).toBe(200)
      const hidden = (await html('/')).text
      expect(hidden).not.toContain(topBar)
      expect(hidden).toContain(sideBox)
    } finally {
      const { topLayout, topBarEnabled, topBarSource, tickerEnabled, tickerSource } = saved
      expect(
        (await save({ topLayout, topBarEnabled, topBarSource, tickerEnabled, tickerSource }))
          .status,
      ).toBe(200)
    }
  })

  it('lets an author add, edit, and delete a breaking headline from the manager block', async () => {
    const originalResponse = await api('/api/globals/breaking-news?depth=0')
    const originalItems = (originalResponse.body?.items as Json[] | undefined) ?? []
    const stamp = Date.now()
    const headline = `خبر عاجل من كاتب ${stamp}`
    let itemId: string | null = null
    try {
      const added = await api('/api/breaking-news/quick-add', {
        method: 'POST',
        token: authorA.token,
        body: { headline, url: '/trending' },
      })
      expect(added.status).toBe(201)

      const afterAdd = await api('/api/globals/breaking-news?depth=0')
      const addedItem = ((afterAdd.body?.items as Json[] | undefined) ?? []).find(
        (item) => item.headline === headline,
      )
      expect(addedItem).toBeTruthy()
      itemId = String(addedItem?.id ?? '')
      expect(itemId).not.toBe('')

      const edited = await api('/api/breaking-news/quick-update', {
        method: 'POST',
        token: authorA.token,
        body: { id: itemId, headline: `${headline} معدل`, url: null },
      })
      expect(edited.status).toBe(200)
      const afterEdit = await api('/api/globals/breaking-news?depth=0')
      const editedItem = ((afterEdit.body?.items as Json[] | undefined) ?? []).find(
        (item) => String(item.id) === itemId,
      )
      expect(editedItem?.headline).toBe(`${headline} معدل`)
      expect(editedItem?.url ?? null).toBeNull()
      expect(editedItem?.addedAt).toBe(addedItem?.addedAt)

      const removed = await api('/api/breaking-news/quick-delete', {
        method: 'POST',
        token: authorA.token,
        body: { id: itemId },
      })
      expect(removed.status).toBe(200)
      const afterDelete = await api('/api/globals/breaking-news?depth=0')
      expect(
        ((afterDelete.body?.items as Json[] | undefined) ?? []).some(
          (item) => String(item.id) === itemId,
        ),
      ).toBe(false)
    } finally {
      const restore = await api('/api/globals/breaking-news', {
        method: 'POST',
        token: admin.token,
        body: { items: originalItems },
      })
      expect(restore.status).toBe(200)
    }
  })
})

describe('public author pages', () => {
  it('renders the directory and a canonical author profile with works and no private account data', async () => {
    const directory = await html('/authors')
    expect(directory.status).toBe(200)
    expect(directory.text).toContain('الكتّاب')

    const listing = await api('/api/articles?limit=1&depth=0')
    const article = (listing.body?.docs as Json[] | undefined)?.[0]
    const authorId = authorIdOf(article?.author)
    expect(authorId).not.toBeNull()

    const bare = await api(`/author/${authorId}`)
    expect(bare.status).toBe(308)
    expect(bare.location).toBeTruthy()
    expect(bare.location).toContain(`/author/${authorId}/`)

    const wrongSlug = await api(`/author/${authorId}/wrong-slug`)
    expect(wrongSlug.status).toBe(308)
    expect(wrongSlug.location).toBe(bare.location)

    const canonicalPath = new URL(bare.location as string, BASE).pathname
    const page = await html(canonicalPath)
    expect(page.status).toBe(200)
    expect(page.text).toContain('مقالات الكاتب')
    expect(page.text).toContain('/article/')
    expect(page.text).not.toContain('@chatrixpress.local')
    expect(page.text).not.toContain('loginAttempts')
    const script = page.text.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    )?.[1]
    expect(script).toBeTruthy()
    const graph = JSON.parse(script as string) as {
      '@graph'?: Array<Record<string, any>>
    }
    const nodes = graph['@graph'] ?? []
    const profilePage = nodes.find((node) => node['@type'] === 'ProfilePage')
    const person = nodes.find((node) => node['@type'] === 'Person')
    expect(profilePage).toBeTruthy()
    expect(person?.name).toBeTruthy()
    expect(String(person?.url)).toContain(`/author/${authorId}/`)
    expect(JSON.stringify(person)).not.toContain('@chatrixpress.local')
  })

  it('adds the author profile URL to the public author projection and sitemap', async () => {
    const listing = await api('/api/articles?limit=1&depth=2')
    const article = (listing.body?.docs as Json[] | undefined)?.[0]
    expect(article).toBeTruthy()
    expect(JSON.stringify(article)).not.toContain('@chatrixpress.local')
    expect(JSON.stringify(article)).not.toContain('loginAttempts')

    const authorId = authorIdOf(article?.author)
    expect(authorId).not.toBeNull()
    const articlePath = `/article/${article?.id}/${encodeURIComponent(String(article?.slug))}`
    const articlePage = await html(articlePath)
    expect(articlePage.status).toBe(200)
    const script = articlePage.text.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    )?.[1]
    expect(script).toBeTruthy()
    const graph = JSON.parse(script as string) as {
      '@graph'?: Array<Record<string, any>>
    }
    const articleNode = graph['@graph']?.find((node) =>
      ['NewsArticle', 'AnalysisNewsArticle', 'OpinionNewsArticle'].includes(String(node['@type'])),
    )
    expect(articleNode?.author?.[0]?.url).toContain(`/author/${authorId}/`)
    expect(String(articleNode?.author?.[0]?.url)).toMatch(/^https?:\/\//)

    const sitemap = await fetch(`${BASE}/sitemap.xml`)
    expect(sitemap.status).toBe(200)
    const xml = await sitemap.text()
    expect(xml).toContain('/authors</loc>')
    expect(xml).toContain(`/author/${authorId}/`)
  })
})

describe('files Google fetches', () => {
  it('serves robots.txt and both sitemaps as complete, valid files', async () => {
    const robots = await fetch(`${BASE}/robots.txt`)
    expect(robots.status).toBe(200)
    expect(robots.headers.get('content-type')).toContain('text/plain')
    const rules = await robots.text()
    expect(rules).toMatch(/^Sitemap: https?:\/\/\S+\/sitemap\.xml$/m)
    expect(rules).toMatch(/^Sitemap: https?:\/\/\S+\/news-sitemap\.xml$/m)

    for (const path of ['/sitemap.xml', '/news-sitemap.xml']) {
      const response = await fetch(`${BASE}${path}`)
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toContain('application/xml')
      expect(response.headers.get('x-robots-tag')).toBeNull()
      const xml = await response.text()
      expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
      expect(xml.trimEnd().endsWith('</urlset>')).toBe(true)
      // Search Console rejects a sitemap without any URL.
      expect(xml).toMatch(/<loc>https?:\/\/[^<\s]+<\/loc>/)
    }
  })

  it('adds a published article at once and drops it when unpublished', async () => {
    const title = `خبر خريطة الموقع ${Date.now()}`
    const source = await api('/api/articles?limit=1&depth=0&sort=-publishedAt')
    const sample = (source.body?.docs as Json[])[0]
    const inSitemap = async (id: unknown) =>
      (await (await fetch(`${BASE}/sitemap.xml`)).text()).includes(`/article/${id}/`)
    // Fill the shared public cache first, so this proves publishing clears it.
    await html('/')
    await inSitemap(0)

    const created = await api('/api/articles', {
      method: 'POST',
      token: admin.token,
      body: {
        title,
        category: sample.category,
        coverImage: sample.coverImage,
        content: sample.content,
        publishedAt: new Date(Date.now() - 1000).toISOString(),
        _status: 'published',
      },
    })
    expect(created.status).toBe(201)
    const id = created.body?.doc?.id
    try {
      expect(await inSitemap(id)).toBe(true)
      expect((await html('/')).text).toContain(title)
      const unpublished = await api(`/api/articles/${id}`, {
        method: 'PATCH',
        token: admin.token,
        body: { _status: 'draft' },
      })
      expect(unpublished.status).toBe(200)
      expect(await inSitemap(id)).toBe(false)
      expect((await html('/')).text).not.toContain(title)
    } finally {
      await api(`/api/articles/${id}`, { method: 'DELETE', token: admin.token })
    }
  })

  it('asks for browser color hints only in the admin panel', async () => {
    expect((await fetch(`${BASE}/`)).headers.get('critical-ch')).toBeNull()
    expect((await fetch(`${BASE}/admin/login`)).headers.get('critical-ch')).toBeTruthy()
  })
})

describe('simplified article editor and direct video upload', () => {
  it('resolves free-form hashtags and creates missing tags for staff only', async () => {
    const stamp = Date.now()
    const tags: Array<string | number> = []
    try {
      const guest = await api('/api/hashtags', {
        method: 'POST',
        body: { values: [`وسم زائر ${stamp}`] },
      })
      expect(guest.status).toBe(403)

      const created = await api('/api/hashtags', {
        method: 'POST',
        token: authorA.token,
        body: { values: [`#وسم محرر ${stamp}`, `وسم محرر ${stamp}`, `وسم ثانٍ ${stamp}`] },
      })
      expect(created.status).toBe(200)
      const returned = (created.body?.tags ?? []) as Json[]
      expect(returned).toHaveLength(2)
      expect(returned[0]?.title).toBe(`وسم محرر ${stamp}`)
      for (const tag of returned) {
        tags.push(tag.id as string | number)
        expect(String(tag.slug)).not.toBe('')
      }

      const resolved = await api(
        `/api/hashtags?ids=${encodeURIComponent(tags.join(','))}`,
        { token: authorA.token },
      )
      expect(resolved.status).toBe(200)
      const titles = ((resolved.body?.tags ?? []) as Json[]).map((tag) => tag.title)
      expect(titles).toEqual([`وسم محرر ${stamp}`, `وسم ثانٍ ${stamp}`])
    } finally {
      for (const id of tags) {
        await api(`/api/tags/${id}`, { method: 'DELETE', token: admin.token })
      }
    }
  })

  it('suggests existing tags and reuses an alias instead of creating a duplicate', async () => {
    const stamp = Date.now()
    const title = `وسم اقتراح ${stamp}`
    const alias = `اسم بديل ${stamp}`
    let tagId: string | number | null = null
    try {
      const created = await api('/api/tags', {
        method: 'POST',
        token: admin.token,
        body: { title, aliases: [alias] },
      })
      expect(created.status).toBe(201)
      tagId = (created.body?.doc?.id as string | number) ?? null
      expect(tagId).not.toBeNull()

      const suggestions = await api(`/api/hashtags?q=${encodeURIComponent(alias)}`, {
        token: authorA.token,
      })
      expect(suggestions.status).toBe(200)
      expect(
        ((suggestions.body?.tags ?? []) as Json[]).some(
          (tag) => String(tag.id) === String(tagId),
        ),
      ).toBe(true)

      const before = await api('/api/tags?limit=1&depth=0', { token: admin.token })
      const resolved = await api('/api/hashtags', {
        method: 'POST',
        token: authorA.token,
        body: { values: [`#${alias}`] },
      })
      expect(resolved.status).toBe(200)
      const resolvedTag = ((resolved.body?.tags ?? []) as Json[])[0]
      expect(String(resolvedTag?.id)).toBe(String(tagId))

      const after = await api('/api/tags?limit=1&depth=0', { token: admin.token })
      expect(after.body?.totalDocs).toBe(before.body?.totalDocs)
    } finally {
      if (tagId !== null) {
        await api(`/api/tags/${tagId}`, { method: 'DELETE', token: admin.token })
      }
    }
  })

  it('accepts a direct video upload, serves byte ranges, and restricts editing', async () => {
    const stamp = Date.now()
    const bytes = mp4Bytes(1024)
    let adminVideoId: string | number | null = null
    let authorVideoId: string | number | null = null
    try {
      const uploaded = await uploadVideo(admin.token, `اختبار-فيديو-${stamp}.mp4`, bytes)
      expect(uploaded.status).toBe(201)
      const doc = uploaded.body?.doc as Json | undefined
      adminVideoId = (doc?.id as string | number) ?? null
      expect(adminVideoId).not.toBeNull()
      expect(doc?.mimeType).toBe('video/mp4')
      expect(Number(doc?.filesize)).toBe(bytes.length)
      expect(String(doc?.title)).toContain('اختبار فيديو')
      expect(String(doc?.url)).toContain('/api/videos/file/')

      const range = await fetch(`${BASE}${String(doc?.url)}`, {
        headers: { range: 'bytes=0-9' },
      })
      expect(range.status).toBe(206)
      expect(range.headers.get('content-range')).toContain('/')
      expect(range.headers.get('accept-ranges')).toBe('bytes')

      const byAuthor = await uploadVideo(authorA.token, `فيديو-كاتب-${stamp}.mp4`, bytes)
      expect(byAuthor.status).toBe(201)
      authorVideoId = (byAuthor.body?.doc?.id as string | number) ?? null
      expect(
        (
          await api(`/api/videos/${authorVideoId}`, {
            method: 'PATCH',
            token: authorA.token,
            body: { title: 'تعديل غير مسموح' },
          })
        ).status,
      ).toBe(403)
      expect(
        (
          await api(`/api/videos/${authorVideoId}`, {
            method: 'DELETE',
            token: authorA.token,
          })
        ).status,
      ).toBe(403)
    } finally {
      for (const id of [adminVideoId, authorVideoId]) {
        if (id !== null) {
          await api(`/api/videos/${id}`, { method: 'DELETE', token: admin.token })
        }
      }
    }
  })

  it('does not truncate an 11 MB video through the proxy matcher', async () => {
    const stamp = Date.now()
    const bytes = mp4Bytes(11 * 1024 * 1024)
    let videoId: string | number | null = null
    try {
      const uploaded = await uploadVideo(admin.token, `حجم-${stamp}.mp4`, bytes)
      expect(uploaded.status).toBe(201)
      const doc = uploaded.body?.doc as Json | undefined
      videoId = (doc?.id as string | number) ?? null
      expect(Number(doc?.filesize)).toBe(bytes.length)
    } finally {
      if (videoId !== null) {
        await api(`/api/videos/${videoId}`, { method: 'DELETE', token: admin.token })
      }
    }
  })

  it('rejects a non-video file disguised as an upload', async () => {
    const form = new FormData()
    form.append(
      'file',
      new Blob([new Uint8Array(Buffer.from('hello'))], { type: 'video/mp4' }),
      'fake.mp4',
    )
    const response = await fetch(`${BASE}/api/videos`, {
      method: 'POST',
      headers: { authorization: `JWT ${admin.token}` },
      body: form,
    })
    expect(response.status).toBe(400)
  })

  it('auto-fills the excerpt and renders an uploaded hero and inline video', async () => {
    const stamp = Date.now()
    const mediaRes = await api('/api/media?limit=1&depth=0&sort=id')
    const media = (mediaRes.body?.docs as Json[] | undefined)?.[0]
    const categories = await api('/api/categories?limit=1&depth=0')
    const category = (categories.body?.docs as Json[] | undefined)?.[0]
    if (!media?.id || !category?.id) {
      throw new Error('Integration tests require seeded media and a category.')
    }

    let videoId: string | number | null = null
    const articleIds: Array<string | number> = []
    try {
      const uploaded = await uploadVideo(admin.token, `فيديو-مقال-${stamp}.mp4`)
      expect(uploaded.status).toBe(201)
      videoId = (uploaded.body?.doc?.id as string | number) ?? null
      expect(videoId).not.toBeNull()

      const bodyText = `نص تجريبي ${stamp} لاختبار الملخص التلقائي.`
      const content = (paragraph: string, extra: Json[] = []) => ({
        root: {
          type: 'root',
          format: '',
          indent: 0,
          version: 1,
          direction: 'rtl',
          children: [
            {
              type: 'paragraph',
              format: '',
              indent: 0,
              version: 1,
              direction: 'rtl',
              textFormat: 0,
              textStyle: '',
              children: [
                {
                  type: 'text',
                  detail: 0,
                  format: 0,
                  mode: 'normal',
                  style: '',
                  text: paragraph,
                  version: 1,
                },
              ],
            },
            ...extra,
          ],
        },
      })

      const created = await api('/api/articles', {
        method: 'POST',
        token: admin.token,
        body: {
          title: `تحقق الفيديو المرفوع ${stamp}`,
          slug: `video-upload-test-${stamp}`,
          category: category.id,
          coverImage: media.id,
          videoFile: videoId,
          articleType: 'news',
          _status: 'published',
          content: content(bodyText),
        },
      })
      expect(created.status).toBe(201)
      const article = created.body?.doc as Json
      articleIds.push(article.id as string | number)
      expect(article.excerpt).toBe(bodyText)

      const pagePath = `/article/${article.id}/${encodeURIComponent(String(article.slug))}`
      const page = await html(pagePath)
      expect(page.status).toBe(200)
      expect(page.text).toContain('video-frame-facade')
      expect(page.text).toContain('video-badge')
      expect(page.text).toContain(`فيديو مقال ${stamp}`)
      expect(page.text).toContain('مقالات ذات صلة')
      expect(page.text).toContain('share-bar-top')
      expect(page.text).toContain('share-bar-end')
      expect(page.text).toContain('حجم النص')
      expect(page.text).toMatch(/<time[^>]*>اليوم \d{2}:\d{2}</)

      const inline = await api('/api/articles', {
        method: 'POST',
        token: admin.token,
        body: {
          title: `تحقق فيديو داخل النص ${stamp}`,
          slug: `video-inline-test-${stamp}`,
          category: category.id,
          coverImage: media.id,
          articleType: 'news',
          _status: 'published',
          content: content('فقرة قبل الفيديو المرفوع.', [
            {
              type: 'block',
              format: '',
              version: 2,
              fields: {
                id: `video-inline-${stamp}`,
                blockName: '',
                blockType: 'videoEmbed',
                video: videoId,
                title: `فيديو مرفوع داخل النص ${stamp}`,
                caption: 'تعليق',
              },
            },
          ]),
        },
      })
      expect(inline.status).toBe(201)
      const inlineArticle = inline.body?.doc as Json
      articleIds.push(inlineArticle.id as string | number)
      const inlinePage = await html(
        `/article/${inlineArticle.id}/${encodeURIComponent(String(inlineArticle.slug))}`,
      )
      expect(inlinePage.status).toBe(200)
      expect(inlinePage.text).toContain('article-inline-video')
      expect(inlinePage.text).toContain(`فيديو مرفوع داخل النص ${stamp}`)

      // A video still used by an article cannot be deleted.
      const blocked = await api(`/api/videos/${videoId}`, {
        method: 'DELETE',
        token: admin.token,
      })
      expect(blocked.status).toBe(400)
    } finally {
      for (const id of articleIds) {
        await api(`/api/articles/${id}`, { method: 'DELETE', token: admin.token })
      }
      if (videoId !== null) {
        await api(`/api/videos/${videoId}`, { method: 'DELETE', token: admin.token })
      }
    }
  })
})

describe('automatic footer', () => {
  it('follows published pages at once on every page and keeps hidden ones out', async () => {
    const stamp = Date.now()
    const slug = `footer-test-${stamp}`
    const footer = async (path: string) =>
      (await html(path)).text.match(/<footer class="site-footer".*?<\/footer>/s)?.[0] ?? ''
    const original = (await api('/api/globals/footer?depth=0')).body as Json
    const layout = [
      {
        blockType: 'content',
        content: {
          root: {
            type: 'root',
            direction: 'rtl',
            format: '',
            indent: 0,
            version: 1,
            children: [
              {
                type: 'paragraph',
                direction: 'rtl',
                format: '',
                indent: 0,
                version: 1,
                children: [{ type: 'text', text: 'نص', format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
              },
            ],
          },
        },
      },
    ]
    let id: number | string | null = null

    try {
      const start = await footer('/trending')
      expect(start).toContain('الأقسام')
      expect(start).toContain('href="/category/')
      expect(start).toContain('social-links-footer')

      const created = await api('/api/pages', {
        method: 'POST',
        token: admin.token,
        body: { title: `صفحة ${stamp}`, slug, layout, _status: 'published' },
      })
      expect(created.status).toBe(201)
      id = (created.body?.doc as Json).id as number
      expect(await footer('/trending')).toContain(`href="/${slug}"`)

      await api(`/api/pages/${id}`, {
        method: 'PATCH',
        token: admin.token,
        body: { title: `عنوان جديد ${stamp}` },
      })
      expect(await footer('/authors')).toContain(`عنوان جديد ${stamp}`)

      const hide = await api('/api/globals/footer', {
        method: 'POST',
        token: admin.token,
        body: { hiddenPages: [id] },
      })
      expect(hide.status).toBe(200)
      expect(await footer('/trending')).not.toContain(slug)
      expect((await html(`/${slug}`)).status).toBe(200)

      await api('/api/globals/footer', {
        method: 'POST',
        token: admin.token,
        body: { hiddenPages: [] },
      })
      expect(await footer('/trending')).toContain(slug)
      await api(`/api/pages/${id}`, {
        method: 'PATCH',
        token: admin.token,
        body: { _status: 'draft' },
      })
      expect(await footer('/trending')).not.toContain(slug)
    } finally {
      if (id !== null) await api(`/api/pages/${id}`, { method: 'DELETE', token: admin.token })
      await api('/api/globals/footer', {
        method: 'POST',
        token: admin.token,
        body: { hiddenPages: original.hiddenPages ?? [] },
      })
    }
  })
})
