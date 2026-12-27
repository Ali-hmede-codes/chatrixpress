import { describe, expect, it } from 'vitest'

import {
  TRENDING_AUTO_MAX,
  TRENDING_AUTO_MIN,
  TRENDING_HOME_LIMIT,
  getTrendingExpiry,
  isTrendingActive,
  normalizeTrendingMode,
  paginate,
  rankAutomaticTrending,
  selectActiveTrending,
  selectHomepageTrending,
  selectManualTrending,
  selectTrending,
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
  breaking?: boolean | null
  featured?: boolean | null
  category?: unknown
  tags?: unknown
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

const ids = (items: A[]) => items.map((item) => item.id)
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString()

/** An ordinary article nobody picked by hand. */
function plain(id: number, hours: number, extra: Partial<A> = {}): A {
  return art({ id, trending: false, publishedAt: hoursAgo(hours), ...extra })
}

describe('manual trending selection', () => {
  it('puts live pins first in saved order, then active flagged articles, without repeats', () => {
    const res = selectManualTrending({
      pinned: [
        art({ id: 10, trending: false, publishedAt: '2026-06-01T00:00:00.000Z' }),
        art({ id: 11, _status: 'draft' }),
        null,
        art({ id: 12, trending: false }),
        art({ id: 10, trending: false }),
        art({ id: 13, publishedAt: '2026-06-10T12:00:01.000Z' }),
      ],
      flagged: [
        art({ id: 12 }),
        art({ id: 20, publishedAt: '2026-06-09T00:00:00.000Z' }),
        art({ id: 21, publishedAt: '2026-06-10T00:00:00.000Z' }),
        art({ id: 22, publishedAt: '2026-01-01T00:00:00.000Z' }),
      ],
      now: NOW,
    })
    expect(ids(res)).toEqual([10, 12, 21, 20])
  })

  it('sorts active flagged articles by end time and supports exclusions', () => {
    const res = selectActiveTrending([art({ id: 1 }), art({ id: 2 }), art({ id: 3 })], NOW, {
      excludeIds: [1],
    })
    expect(ids(res)).toEqual([3, 2])
  })
})

describe('automatic trending ranking', () => {
  it('prefers newer articles when nothing else differs', () => {
    expect(ids(rankAutomaticTrending([plain(1, 30), plain(2, 2), plain(3, 10)], NOW))).toEqual([
      2, 3, 1,
    ])
  })

  it('lifts breaking and featured articles over slightly newer ones, but not over a fresh day', () => {
    expect(
      ids(
        rankAutomaticTrending(
          [plain(1, 1), plain(2, 8, { breaking: true }), plain(3, 8, { featured: true })],
          NOW,
        ),
      ),
    ).toEqual([2, 3, 1])
    expect(
      ids(rankAutomaticTrending([plain(1, 1), plain(2, 40, { breaking: true })], NOW)),
    ).toEqual([1, 2])
  })

  it('lifts articles whose tag or category is busy, reading ids and documents alike', () => {
    const tagged = [
      plain(1, 1, { tags: [9] }),
      plain(2, 6, { tags: [5] }),
      plain(3, 20, { tags: [{ id: 5 }] }),
      plain(4, 21, { tags: ['5'] }),
    ]
    expect(ids(rankAutomaticTrending(tagged, NOW))[0]).toBe(2)
    const byCategory = [
      plain(1, 1, { category: 7 }),
      plain(2, 3, { category: 8 }),
      plain(3, 20, { category: { id: 8 } }),
    ]
    expect(ids(rankAutomaticTrending(byCategory, NOW))[0]).toBe(1)
    const busier = [...byCategory, plain(4, 21, { category: 8 }), plain(5, 22, { category: 8 })]
    expect(ids(rankAutomaticTrending(busier, NOW))[0]).toBe(2)
  })

  it('never returns drafts, future, undated, repeated or excluded articles', () => {
    const res = rankAutomaticTrending(
      [
        plain(1, 1, { _status: 'draft' }),
        plain(2, -1),
        plain(3, 1, { publishedAt: null }),
        plain(4, 1),
        plain(4, 1),
        plain(5, 1),
        null,
      ],
      NOW,
      ['5'],
    )
    expect(ids(res)).toEqual([4])
  })

  it('does not bring back an article whose end time has passed', () => {
    const res = rankAutomaticTrending(
      [
        plain(1, 5, { trendingUntil: hoursAgo(1) }),
        plain(2, 60, { trending: true }),
        plain(3, 60),
        plain(4, 5, { trending: true, trendingUntil: hoursAgo(-1) }),
      ],
      NOW,
    )
    expect(ids(res)).toEqual([4, 3])
  })

  it('tops up a short list with older articles and caps a long one', () => {
    const old = Array.from({ length: 30 }, (_, i) => plain(100 + i, 24 * (10 + i), { breaking: true }))
    const quiet = rankAutomaticTrending([...old].reverse().concat(plain(1, 100)), NOW)
    expect(quiet).toHaveLength(TRENDING_AUTO_MIN)
    expect(ids(quiet).slice(0, 3)).toEqual([1, 100, 101])
    const busy = Array.from({ length: 40 }, (_, i) => plain(i + 1, i + 1))
    expect(rankAutomaticTrending([...busy, ...old], NOW)).toHaveLength(TRENDING_AUTO_MAX)
  })
})

describe('trending modes', () => {
  const input = {
    pinned: [plain(1, 200)],
    flagged: [art({ id: 2 }), art({ id: 1 })],
    candidates: [plain(1, 200), art({ id: 2 }), plain(3, 1), plain(4, 2)],
    now: NOW,
  }

  it('mixed: manual picks first, automatic articles after them, no repeats', () => {
    const res = selectTrending({ mode: 'mixed', ...input })
    expect(ids(res.manual)).toEqual([1, 2])
    expect(ids(res.automatic)).toEqual([3, 4])
  })

  it('auto: ignores pins and flags as picks, but may still rank those articles', () => {
    const res = selectTrending({ mode: 'auto', ...input })
    expect(res.manual).toEqual([])
    expect(ids(res.automatic)).toEqual([3, 4, 2, 1])
  })

  it('manual: only what an admin picked, even when that is nothing', () => {
    expect(selectTrending({ mode: 'manual', ...input })).toMatchObject({
      manual: [{ id: 1 }, { id: 2 }],
      automatic: [],
    })
    expect(selectTrending({ mode: 'manual', candidates: input.candidates, now: NOW })).toEqual({
      manual: [],
      automatic: [],
    })
  })

  it('treats a missing or unknown stored mode as mixed', () => {
    expect(normalizeTrendingMode(undefined)).toBe('mixed')
    expect(normalizeTrendingMode('views')).toBe('mixed')
    expect(normalizeTrendingMode('auto')).toBe('auto')
    expect(normalizeTrendingMode('manual')).toBe('manual')
  })
})

describe('homepage trending section', () => {
  const automatic = [plain(1, 1), plain(2, 2), plain(3, 3), plain(4, 4), plain(5, 5), plain(6, 6)]

  it('keeps manual picks first and caps the section', () => {
    const res = selectHomepageTrending({ manual: [plain(9, 1), plain(8, 1)], automatic })
    expect(ids(res)).toEqual([9, 8, 1, 2, 3])
    expect(res).toHaveLength(TRENDING_HOME_LIMIT)
  })

  it('skips automatic articles already shown above, never manual ones', () => {
    const res = selectHomepageTrending({
      manual: [plain(9, 1)],
      automatic,
      shownIds: ['9', 1, 2],
    })
    expect(ids(res)).toEqual([9, 3, 4, 5, 6])
  })

  it('repeats articles from the top only when nothing else is left', () => {
    const res = selectHomepageTrending({ manual: [], automatic, shownIds: [1, 2, 3, 4] })
    expect(ids(res)).toEqual([5, 6, 1, 2, 3])
  })
})

describe('trending pagination', () => {
  it('paginates with safe page values', () => {
    const items = [1, 2, 3, 4, 5, 6, 7]
    expect(paginate(items, 1, 3)).toEqual([1, 2, 3])
    expect(paginate(items, 2, 3)).toEqual([4, 5, 6])
    expect(paginate(items, 3, 3)).toEqual([7])
    expect(paginate(items, 0, 3)).toEqual([1, 2, 3])
    expect(paginate(items, -2, 3)).toEqual([1, 2, 3])
    expect(paginate(items, 99, 3)).toEqual([])
  })
})
