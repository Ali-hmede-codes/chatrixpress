import { describe, expect, it } from 'vitest'

import { pickRelatedArticles } from '../../src/features/related-articles/lib/rank'

const article = {
  id: 1,
  category: 10,
  tags: [100, 101],
  publishedAt: '2026-12-19T10:00:00.000Z',
}

describe('automatic related articles', () => {
  it('ranks shared tags and same category ahead of unrelated newer articles', () => {
    const candidates = [
      { id: 2, category: 20, tags: [], publishedAt: '2026-12-19T12:00:00.000Z' },
      { id: 3, category: 10, tags: [], publishedAt: '2026-12-18T10:00:00.000Z' },
      { id: 4, category: 30, tags: [100, 101], publishedAt: '2026-12-17T10:00:00.000Z' },
      { id: 5, category: 10, tags: [100], publishedAt: '2026-12-16T10:00:00.000Z' },
    ]
    expect(pickRelatedArticles(article, candidates).map((doc) => doc.id)).toEqual([4, 5, 3])
  })

  it('excludes the current article, duplicates, drafts, and enforces the limit', () => {
    const candidates = [
      { id: 1, category: 10, tags: [100], publishedAt: '2026-12-19T12:00:00.000Z' },
      { id: 2, category: 10, tags: [], publishedAt: '2026-12-19T11:00:00.000Z' },
      { id: 2, category: 10, tags: [], publishedAt: '2026-12-19T11:00:00.000Z' },
      { id: 3, category: 10, tags: [], publishedAt: '2026-12-19T09:00:00.000Z', _status: 'draft' },
      { id: 4, category: 10, tags: [], publishedAt: '2026-12-19T08:00:00.000Z' },
    ]
    expect(pickRelatedArticles(article, candidates, 2).map((doc) => doc.id)).toEqual([2, 4])
  })

  it('supports duplicate tags across mixed id and timestamp shapes', () => {
    const mixed = {
      id: 'a',
      category: { id: 10 },
      tags: [{ id: 100 }, 100, 101],
    }
    const candidates = [
      { id: 'b', category: 10, tags: [100], publishedAt: new Date('2026-12-19T12:00:00Z') },
      { id: 'c', category: '10', tags: [{ id: 101 }], publishedAt: '2026-12-19T13:00:00Z' },
    ]
    expect(pickRelatedArticles(mixed, candidates, 2).map((doc) => doc.id)).toEqual(['c', 'b'])
  })
})
