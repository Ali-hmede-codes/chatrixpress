import { describe, expect, it } from 'vitest'

import {
  filterActiveQuickNewsRows,
  isQuickNewsExpired,
  normalizeQuickNewsItems,
  stampQuickNewsAddedAt,
} from '../../src/features/quick-news/lib'

describe('quick ticker and breaking items', () => {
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
      { id: 'breaking-a', title: 'خبر عاجل', href: 'https://example.com/x' },
      { id: 'breaking-b', title: 'خبر بدون رابط', href: null },
      { id: 'breaking-c', title: 'رابط غير آمن', href: null },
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
})
