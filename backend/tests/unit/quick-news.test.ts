import { describe, expect, it } from 'vitest'

import {
  filterExpiredQuickNewsAfterRead,
  SKIP_QUICK_NEWS_READ_FILTER,
  stampAndPruneQuickNews,
} from '../../src/features/quick-news/hooks'
import { pruneExpiredBreakingNews } from '../../src/features/quick-news/cleanup'
import {
  deleteBreakingNewsItem,
  quickAddBreakingNews,
  updateBreakingNewsItem,
} from '../../src/features/quick-news/endpoint'
import {
  filterActiveQuickNewsRows,
  isQuickNewsExpired,
  normalizeQuickNewsItems,
  quickNewsMedia,
  sortQuickNewsNewestFirst,
  stampQuickNewsAddedAt,
} from '../../src/features/quick-news/lib'
import {
  normalizeHomepageTickerSource,
  tickerSourceVisibility,
} from '../../src/features/quick-news/sources'

describe('quick ticker and breaking items', () => {
  const plain = { href: null, breaking: true, media: null, addedAt: null }

  it('treats headlines as breaking unless the editor chose a normal one', () => {
    const rows = [undefined, null, true, false].map((breaking, id) => ({ id, headline: 'خبر', breaking }))
    expect(normalizeQuickNewsItems(rows, 'breaking').map((item) => item.breaking)).toEqual([
      true, true, true, false,
    ])
  })

  it('finds the one image or video of a headline', () => {
    const image = { id: 1, url: '/api/media/file/a.jpg' }
    const video = { id: 2, url: '/api/videos/file/a.mp4', mimeType: 'video/mp4' }
    const youtube = 'https://youtu.be/dQw4w9WgXcQ'
    expect(quickNewsMedia({ image })).toEqual({ type: 'image', image })
    expect(quickNewsMedia({ video, url: youtube })).toMatchObject({
      type: 'video',
      linked: false,
      video: { provider: 'direct', sourceUrl: video.url },
    })
    expect(quickNewsMedia({ url: youtube })).toMatchObject({
      type: 'video',
      linked: true,
      video: { provider: 'youtube' },
    })
    // An uploaded image wins, and the link stays a normal link.
    expect(quickNewsMedia({ image, url: youtube })?.type).toBe('image')
    // Bare ids (depth 0) and deleted files are not media.
    expect(quickNewsMedia({ image: 1, video: null, url: '/article/7' })).toBeNull()
  })

  it('plays a video link instead of leaving the site', () => {
    const rows = [{ id: 'v', headline: 'فيديو', url: 'https://vimeo.com/123456' }]
    expect(normalizeQuickNewsItems(rows, 'breaking')[0]).toMatchObject({
      href: null,
      media: { type: 'video', linked: true },
    })
  })

  it('keeps safe optional links, skips empty rows, and ignores unsafe URLs', () => {
    expect(
      normalizeQuickNewsItems(
        [
          { id: 'a', headline: '  خبر عاجل  ', url: 'https://example.com/x' },
          { id: 'b', headline: 'خبر بدون رابط', url: '' },
          { id: 'c', headline: 'رابط غير آمن', url: 'javascript:alert(1)' },
          { id: 'd', headline: '   ', url: '/trending' },
        ],
        'breaking',
      ),
    ).toEqual([
      { ...plain, id: 'breaking-a', title: 'خبر عاجل', href: 'https://example.com/x' },
      { ...plain, id: 'breaking-b', title: 'خبر بدون رابط' },
      { ...plain, id: 'breaking-c', title: 'رابط غير آمن' },
    ])
    expect(normalizeQuickNewsItems(null, 'ticker')).toEqual([])
  })

  it('expires manual headlines after 24 hours', () => {
    const now = new Date('2026-12-20T12:00:00.000Z')
    const items = [
      { id: 'new', headline: 'جديد', addedAt: '2026-12-19T13:00:00.000Z' },
      { id: 'edge', headline: 'حد', addedAt: '2026-12-19T12:00:00.000Z' },
      { id: 'old', headline: 'قديم', addedAt: '2026-12-18T12:00:00.000Z' },
      { id: 'legacy', headline: 'بدون وقت' },
    ]
    expect(isQuickNewsExpired(items[0], now)).toBe(false)
    expect(isQuickNewsExpired(items[1], now)).toBe(true)
    expect(filterActiveQuickNewsRows(items, now).map((item) => item.id)).toEqual([
      'new',
      'legacy',
    ])
    expect(
      filterActiveQuickNewsRows(
        [{ id: 'x', headline: 'x', addedAt: '2026-12-20T00:00:00.000Z' }],
        now,
      ),
    ).toEqual([{ id: 'x', headline: 'x', addedAt: '2026-12-20T00:00:00.000Z' }])
  })

  it('stamps missing times while preserving existing row times', () => {
    const now = new Date('2026-12-20T12:00:00.000Z')
    const previous = [{ id: 'old', addedAt: '2026-12-19T13:00:00.000Z' }]
    expect(
      stampQuickNewsAddedAt<Record<string, unknown>>(
        [
          { id: 'new', headline: 'جديد' },
          { id: 'old', headline: 'محرر' },
        ],
        previous,
        now,
      ),
    ).toEqual([
      { id: 'new', headline: 'جديد', addedAt: '2026-12-20T12:00:00.000Z' },
      { id: 'old', headline: 'محرر', addedAt: '2026-12-19T13:00:00.000Z' },
    ])
  })

  it('puts the newest-created rows first in the admin, API and public list', () => {
    const atMinutesAgo = (minutes: number) =>
      new Date(Date.now() - minutes * 60 * 1000).toISOString()
    const rows = [
      { id: 'old', headline: 'قديم', addedAt: atMinutesAgo(30) },
      { id: 'new', headline: 'جديد', addedAt: atMinutesAgo(10) },
      { id: 'mid', headline: 'وسط', addedAt: atMinutesAgo(20) },
    ]
    const sorted = sortQuickNewsNewestFirst(rows)
    expect(sorted.map((row) => row.id)).toEqual(['new', 'mid', 'old'])
    expect(normalizeQuickNewsItems(rows, 'breaking').map((item) => item.id)).toEqual([
      'breaking-new',
      'breaking-mid',
      'breaking-old',
    ])
  })

  it('sorts a newly saved bottom row to the top', () => {
    const oldAddedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const previous = [{ id: 'old', headline: 'قديم', addedAt: oldAddedAt }]
    const saved = stampAndPruneQuickNews({
      data: {
        items: [
          { id: 'old', headline: 'قديم', addedAt: oldAddedAt },
          { headline: 'عاجل جديد' },
        ],
      },
      originalDoc: { items: previous },
    } as never)
    expect(saved.items.map((item: { headline?: unknown }) => item.headline)).toEqual([
      'عاجل جديد',
      'قديم',
    ])
  })
})

describe('homepage ticker source controls', () => {
  it('defaults missing or unknown values to breaking + latest articles', () => {
    expect(normalizeHomepageTickerSource(undefined)).toBe('both')
    expect(normalizeHomepageTickerSource('something-else')).toBe('both')
    expect(normalizeHomepageTickerSource('breakingOnly')).toBe('breakingOnly')
    expect(normalizeHomepageTickerSource('latestOnly')).toBe('latestOnly')
  })

  it('maps each source to the right bar content and label', () => {
    expect(tickerSourceVisibility('both')).toEqual({
      showArticles: true,
      showBreaking: true,
      topBarLabel: 'آخر الأخبار',
    })
    expect(tickerSourceVisibility('breakingOnly')).toEqual({
      showArticles: false,
      showBreaking: true,
      topBarLabel: 'الأخبار العاجلة',
    })
    expect(tickerSourceVisibility('latestOnly')).toEqual({
      showArticles: true,
      showBreaking: false,
      topBarLabel: 'آخر الأخبار',
    })
  })
})

describe('breaking-news cleanup and read filtering', () => {
  const now = Date.now()
  const old = new Date(now - 25 * 60 * 60 * 1000).toISOString()
  const fresh = new Date(now - 60 * 1000).toISOString()
  const stored = [
    { id: 'old', headline: 'منتهي', addedAt: old },
    { id: 'fresh', headline: 'جديد', addedAt: fresh },
  ]

  it('hides expired rows from normal reads but can read the raw stored rows for cleanup', async () => {
    const normal = await filterExpiredQuickNewsAfterRead({
      doc: { items: stored },
      req: { context: {} },
    } as never)
    expect(normal.items).toEqual([stored[1]])

    const raw = await filterExpiredQuickNewsAfterRead({
      doc: { items: stored },
      req: { context: { [SKIP_QUICK_NEWS_READ_FILTER]: true } },
    } as never)
    expect(raw.items).toEqual(stored)
  })

  it('deletes expired stored rows without requiring an admin Save', async () => {
    const updates: Array<Record<string, unknown>> = []
    const req = {
      context: {},
      payload: {
        findGlobal: async () => ({ items: stored }),
        updateGlobal: async (args: Record<string, unknown>) => {
          updates.push(args)
          return { items: (args.data as { items: unknown[] }).items }
        },
      },
    }
    const result = await pruneExpiredBreakingNews({ req } as never)
    expect(result).toEqual({ output: { removed: 1 } })
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      slug: 'breaking-news',
      data: { items: [stored[1]] },
      overrideAccess: true,
    })
    expect(req.context).toEqual({})
  })

  it('does not write the global when nothing is expired', async () => {
    let updates = 0
    const req = {
      context: {},
      payload: {
        findGlobal: async () => ({ items: [stored[1]] }),
        updateGlobal: async () => {
          updates += 1
        },
      },
    }
    const result = await pruneExpiredBreakingNews({ req } as never)
    expect(result.output.removed).toBe(0)
    expect(updates).toBe(0)
  })
})

describe('instant breaking-news endpoint', () => {
  it('allows staff authors, rejects guests, and validates the headline/link', async () => {
    const baseReq = {
      user: null,
      json: async () => ({ headline: 'عاجل' }),
      payload: { findGlobal: async () => ({ items: [] }), updateGlobal: async () => ({}) },
    }
    const guest = await quickAddBreakingNews(baseReq as never)
    expect(guest.status).toBe(403)

    const author = await quickAddBreakingNews({
      ...baseReq,
      user: { id: 2, role: 'author' },
    } as never)
    expect(author.status).toBe(201)

    const adminReq = {
      ...baseReq,
      user: { id: 1, role: 'admin' },
    }
    const empty = await quickAddBreakingNews({
      ...adminReq,
      json: async () => ({ headline: '   ' }),
    } as never)
    expect(empty.status).toBe(400)

    const unsafe = await quickAddBreakingNews({
      ...adminReq,
      json: async () => ({ headline: 'عاجل', url: 'javascript:alert(1)' }),
    } as never)
    expect(unsafe.status).toBe(400)
  })

  it('immediately prepends a new headline for an admin without the global Save button', async () => {
    const captured: { update: Record<string, unknown> | null } = { update: null }
    const original = { id: 'old', headline: 'قديم', addedAt: new Date().toISOString() }
    const req = {
      user: { id: 1, role: 'admin' },
      json: async () => ({ headline: '  عاجل جديد  ', url: '/trending' }),
      payload: {
        findGlobal: async () => ({ items: [original] }),
        updateGlobal: async (args: Record<string, unknown>) => {
          captured.update = args
          return { items: (args.data as { items: unknown[] }).items }
        },
      },
    }
    const response = await quickAddBreakingNews(req as never)
    expect(response.status).toBe(201)
    expect(captured.update).not.toBeNull()
    const items = (captured.update?.data as { items: Array<Record<string, unknown>> }).items
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ headline: 'عاجل جديد', url: '/trending' })
    expect(typeof items[0]?.addedAt).toBe('string')
    expect(items[1]).toEqual(original)
  })

  describe('type and attachment', () => {
    const saved = { id: 'a', headline: 'خبر', url: null, breaking: false, image: 5, video: null }

    async function send(handler: typeof quickAddBreakingNews, body: unknown, fileExists = true) {
      const state: { items?: Array<Record<string, unknown>>; looked?: unknown } = {}
      const response = await handler({
        user: { id: 2, role: 'author' },
        json: async () => body,
        payload: {
          findGlobal: async () => ({ items: [saved] }),
          findByID: async ({ collection, id }: Record<string, unknown>) => {
            state.looked = [collection, id]
            return fileExists ? { id } : null
          },
          updateGlobal: async (args: { data: { items: Array<Record<string, unknown>> } }) => {
            state.items = args.data.items
          },
        },
      } as never)
      return { status: response.status, item: state.items?.[0], looked: state.looked }
    }

    it('adds breaking text by default, and a normal headline with a file when asked', async () => {
      const text = await send(quickAddBreakingNews, { headline: 'نص' })
      expect(text.item).toMatchObject({ headline: 'نص', breaking: true })
      const image = await send(quickAddBreakingNews, { headline: 'صورة', breaking: false, image: 7 })
      expect(image).toMatchObject({
        status: 201,
        looked: ['media', 7],
        item: { breaking: false, image: 7, video: null },
      })
      const video = await send(quickAddBreakingNews, { headline: 'فيديو', video: '8', image: null })
      expect(video).toMatchObject({ looked: ['videos', 8], item: { video: 8, image: null } })
    })

    it('rejects bad values, both files at once, and files that no longer exist', async () => {
      for (const extra of [{ breaking: 'no' }, { image: 'x' }, { video: -1 }, { image: 1, video: 2 }]) {
        const result = await send(quickAddBreakingNews, { headline: 'خبر', ...extra })
        expect(result.status, JSON.stringify(extra)).toBe(400)
      }
      const gone = await send(quickAddBreakingNews, { headline: 'خبر', image: 9 }, false)
      expect(gone).toMatchObject({ status: 400, item: undefined })
    })

    it('keeps what an edit leaves out, replaces the file, and removes it with null', async () => {
      const edit = (extra: object) =>
        send(updateBreakingNewsItem, { id: 'a', headline: 'معدل', ...extra })
      expect((await edit({})).item).toMatchObject({ breaking: false, image: 5 })
      expect((await edit({ video: 3 })).item).toMatchObject({ image: null, video: 3 })
      expect((await edit({ image: null, breaking: true })).item).toMatchObject({
        image: null,
        breaking: true,
      })
    })
  })

  it('lets an author edit a headline while preserving its original addedAt timestamp', async () => {
    const captured: { update: Record<string, unknown> | null } = { update: null }
    const first = {
      id: 'first',
      headline: 'الخبر الأول',
      url: '/first',
      addedAt: '2026-12-23T10:00:00.000Z',
    }
    const second = {
      id: 'second',
      headline: 'الخبر الثاني',
      url: null,
      addedAt: '2026-12-23T09:00:00.000Z',
    }
    const req = {
      user: { id: 2, role: 'author' },
      json: async () => ({ id: 'second', headline: '  بعد التعديل  ', url: '/edited' }),
      payload: {
        findGlobal: async () => ({ items: [first, second] }),
        updateGlobal: async (args: Record<string, unknown>) => {
          captured.update = args
          return { items: (args.data as { items: unknown[] }).items }
        },
      },
    }
    const response = await updateBreakingNewsItem(req as never)
    expect(response.status).toBe(200)
    const items = (captured.update?.data as { items: Array<Record<string, unknown>> }).items
    expect(items[0]).toEqual(first)
    expect(items[1]).toEqual({
      ...second,
      headline: 'بعد التعديل',
      url: '/edited',
    })
    expect(items[1]?.addedAt).toBe(second.addedAt)
  })

  it('lets an author delete only the chosen headline', async () => {
    const captured: { update: Record<string, unknown> | null } = { update: null }
    const first = { id: 'first', headline: 'الأول', addedAt: new Date().toISOString() }
    const second = { id: 'second', headline: 'الثاني', addedAt: new Date().toISOString() }
    const req = {
      user: { id: 2, role: 'author' },
      json: async () => ({ id: 'second' }),
      payload: {
        findGlobal: async () => ({ items: [first, second] }),
        updateGlobal: async (args: Record<string, unknown>) => {
          captured.update = args
          return { items: (args.data as { items: unknown[] }).items }
        },
      },
    }
    const response = await deleteBreakingNewsItem(req as never)
    expect(response.status).toBe(200)
    expect((captured.update?.data as { items: unknown[] }).items).toEqual([first])
  })

  it('forbids guests and reports a missing item for edit/delete', async () => {
    const guest = await updateBreakingNewsItem({
      user: null,
      json: async () => ({ id: 'first', headline: 'تعديل' }),
      payload: { findGlobal: async () => ({ items: [] }), updateGlobal: async () => ({}) },
    } as never)
    expect(guest.status).toBe(403)
    const guestDelete = await deleteBreakingNewsItem({
      user: null,
      json: async () => ({ id: 'first' }),
      payload: { findGlobal: async () => ({ items: [] }), updateGlobal: async () => ({}) },
    } as never)
    expect(guestDelete.status).toBe(403)

    const missing = await deleteBreakingNewsItem({
      user: { id: 1, role: 'admin' },
      json: async () => ({ id: 'missing' }),
      payload: { findGlobal: async () => ({ items: [] }), updateGlobal: async () => ({}) },
    } as never)
    expect(missing.status).toBe(404)
  })
})
