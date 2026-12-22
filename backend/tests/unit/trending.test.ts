import { describe, expect, it } from 'vitest'

import {
  TRENDING_HOME_LIMIT,
  getTrendingExpiry,
  isTrendingActive,
  paginate,
  selectActiveTrending,
  selectHomepageTrending,
  selectTrendingPage,
} from '../../src/features/trending/lib/trending'

const NOW = new Date('2026-06-10T12:00:00.000Z')

type A = {
  id: number | string
  _status?: string | null
  trending?: boolean | null
  trendingUntil?: string | number | Date | null
  publishedAt?: string | number | Date | null
  title?: string | null
  slug?: string | null
}

function art(partial: Partial<A> & { id: number | string }): A {
  return {
    _status: 'published',
    trending: true,
    publishedAt: '2026-06-10T06:00:00.000Z',
    slug: `news-${partial.id}`,
    title: `خبر ${partial.id}`,
    ...partial,
  }
}

describe('trending activity rules', () => {
  it('is active when published, flagged, and within 48h of publishedAt', () => {
    expect(isTrendingActive(art({ id: 1 }), NOW)).toBe(true)
    // 47h59m after publish
    expect(
      isTrendingActive(
        art({ id: 2, publishedAt: '2026-06-08T12:00:01.000Z' }),
        NOW,
      ),
    ).toBe(true)
    // 48h+ after publish
    expect(
      isTrendingActive(
        art({ id: 3, publishedAt: '2026-06-08T12:00:00.000Z' }),
        NOW,
      ),
    ).toBe(true) // boundary now === expiry is still active
    expect(
      isTrendingActive(
        art({ id: 4, publishedAt: '2026-06-08T11:59:59.000Z' }),
        NOW,
      ),
    ).toBe(false)
  })

  it('never trends unpublished, unflagged, or future-dated articles', () => {
    expect(isTrendingActive(art({ id: 1, _status: 'draft' }), NOW)).toBe(false)
    expect(isTrendingActive(art({ id: 2, trending: false }), NOW)).toBe(false)
    expect(isTrendingActive(art({ id: 3, trending: null }), NOW)).toBe(false)
    expect(
      isTrendingActive(art({ id: 4, publishedAt: '2026-06-10T12:00:01.000Z' }), NOW),
    ).toBe(false)
    expect(isTrendingActive(art({ id: 5, publishedAt: null }), NOW)).toBe(false)
    expect(isTrendingActive(null, NOW)).toBe(false)
  })

  it('lets explicit trendingUntil override publishedAt + 48h', () => {
    const a = art({
      id: 1,
      publishedAt: '2026-06-01T00:00:00.000Z',
      trendingUntil: '2026-06-11T00:00:00.000Z',
    })
    expect(getTrendingExpiry(a)?.toISOString()).toBe('2026-06-11T00:00:00.000Z')
    expect(isTrendingActive(a, NOW)).toBe(true)
    const expired = art({
      id: 2,
      trendingUntil: '2026-06-10T11:59:59.000Z',
    })
    expect(isTrendingActive(expired, NOW)).toBe(false)
    const invalid = art({
      id: 3,
      publishedAt: '2026-06-01T00:00:00.000Z',
      trendingUntil: 'not-a-date',
    })
    // falls back to publishedAt + 48h → expired
    expect(isTrendingActive(invalid, NOW)).toBe(false)
  })

  it('accepts Date, timestamp and ISO strings', () => {
    const iso = art({ id: 1, publishedAt: '2026-06-10T06:00:00.000Z' })
    const date = art({ id: 2, publishedAt: new Date('2026-06-10T06:00:00.000Z') })
    const ms = art({ id: 3, publishedAt: Date.parse('2026-06-10T06:00:00.000Z') })
    expect(getTrendingExpiry(iso)?.getTime()).toBe(getTrendingExpiry(date)?.getTime())
    expect(getTrendingExpiry(ms)?.getTime()).toBe(getTrendingExpiry(date)?.getTime())
  })
})

describe('homepage trending selection', () => {
  it('puts pinned published items first in order, then fills with active flagged', () => {
    const pinned = [
      art({ id: 10, trending: false, publishedAt: '2026-06-01T00:00:00.000Z' }),
      art({ id: 11, _status: 'draft' }),
      null,
      art({ id: 12, trending: false }),
      art({ id: 10, trending: false }), // duplicate
    ]
    const active = [
      art({ id: 20, publishedAt: '2026-06-10T00:00:00.000Z' }),
      art({ id: 21, publishedAt: '2026-06-09T00:00:00.000Z' }),
      art({ id: 22, publishedAt: '2026-06-08T00:00:00.000Z' }),
      art({ id: 23, publishedAt: '2026-06-10T00:00:00.000Z' }),
      art({ id: 24, publishedAt: '2026-06-10T00:00:00.000Z' }),
      art({ id: 25, publishedAt: '2026-06-10T00:00:00.000Z' }),
    ]
    const res = selectHomepageTrending({ pinned, activeCandidates: active, now: NOW })
    expect(res.pinned.map((x) => x.id)).toEqual([10, 12])
    // active sorted by expiry desc (publishedAt + 48h → publishedAt desc), tie by id desc;
    // the fill is capped at limit - pinned.length = 5 - 2 = 3 items.
    expect(res.active.map((x) => x.id)).toEqual([25, 24, 23])
    expect(res.combined.map((x) => x.id)).toEqual([10, 12, 25, 24, 23])
    expect(res.combined).toHaveLength(TRENDING_HOME_LIMIT)
  })

  it('excludes pinned ids from active fill and caps at 5', () => {
    const res = selectHomepageTrending({
      pinned: [art({ id: 1, trending: true })],
      activeCandidates: [art({ id: 1 }), art({ id: 2 }), art({ id: 3 }), art({ id: 4 }), art({ id: 5 }), art({ id: 6 })],
      now: NOW,
    })
    expect(res.combined.map((x) => x.id)).toEqual([1, 6, 5, 4, 3])
  })

  it('falls back to latest published when no pinned and no active', () => {
    const res = selectHomepageTrending({
      pinned: [],
      activeCandidates: [art({ id: 9, trending: false })],
      fallbackCandidates: [
        art({ id: 1, trending: false, publishedAt: '2026-06-01T00:00:00.000Z' }),
        art({ id: 2, trending: false, publishedAt: '2026-06-05T00:00:00.000Z' }),
        art({ id: 3, _status: 'draft', publishedAt: '2026-06-09T00:00:00.000Z' }),
        art({ id: 4, trending: false, publishedAt: '2026-06-11T00:00:00.000Z' }),
        art({ id: 5, trending: false, publishedAt: '2026-06-03T00:00:00.000Z' }),
        art({ id: 6, trending: false, publishedAt: '2026-06-04T00:00:00.000Z' }),
        art({ id: 7, trending: false, publishedAt: '2026-06-02T00:00:00.000Z' }),
      ],
      now: NOW,
    })
    expect(res.combined.map((x) => x.id)).toEqual([2, 6, 5, 7, 1])
    expect(res.pinned).toEqual([])
    expect(res.active).toEqual([])
  })

  it('returns pinned only when no active exist (no fallback mixed in)', () => {
    const res = selectHomepageTrending({
      pinned: [art({ id: 1, trending: false })],
      activeCandidates: [],
      fallbackCandidates: [art({ id: 2, trending: false })],
      now: NOW,
    })
    expect(res.combined.map((x) => x.id)).toEqual([1])
  })
})

describe('/trending page selection and pagination', () => {
  it('combines all pinned published items with all active flagged, deduped', () => {
    const res = selectTrendingPage({
      pinned: [art({ id: 1, trending: false }), art({ id: 2, trending: false })],
      activeCandidates: [
        art({ id: 2, publishedAt: '2026-06-10T00:00:00.000Z' }),
        art({ id: 3, publishedAt: '2026-06-09T00:00:00.000Z' }),
        art({ id: 4, publishedAt: '2026-06-10T00:00:00.000Z' }),
        art({ id: 5, publishedAt: '2026-01-01T00:00:00.000Z' }),
      ],
      now: NOW,
    })
    expect(res.map((x) => x.id)).toEqual([1, 2, 4, 3])
  })

  it('paginates with safe page values', () => {
    const items = [1, 2, 3, 4, 5, 6, 7]
    expect(paginate(items, 1, 3)).toEqual([1, 2, 3])
    expect(paginate(items, 2, 3)).toEqual([4, 5, 6])
    expect(paginate(items, 3, 3)).toEqual([7])
    expect(paginate(items, 0, 3)).toEqual([1, 2, 3])
    expect(paginate(items, -2, 3)).toEqual([1, 2, 3])
    expect(paginate(items, 99, 3)).toEqual([])
  })

  it('selectActiveTrending supports exclusions and limit', () => {
    const res = selectActiveTrending(
      [art({ id: 1 }), art({ id: 2 }), art({ id: 3 })],
      NOW,
      { excludeIds: [1], limit: 1 },
    )
    expect(res.map((x) => x.id)).toEqual([3])
  })
})
