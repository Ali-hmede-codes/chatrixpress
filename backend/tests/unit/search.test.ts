import { describe, expect, it } from 'vitest'

import {
  SEARCH_PAGE_SIZE,
  SEARCH_PRIORITY_DEFAULT,
  SEARCH_PRIORITY_FEATURED,
  SEARCH_PRIORITY_TRENDING,
  buildSearchWhere,
  parseSearchPage,
  parseSearchQuery,
  priorityForArticle,
  searchDocArticleId,
} from '../../src/features/search/lib/search'

describe('search priority', () => {
  it('maps editorial flags only: featured 10, trending 5, else 1', () => {
    expect(priorityForArticle({ featured: true, trending: false })).toBe(SEARCH_PRIORITY_FEATURED)
    expect(priorityForArticle({ featured: false, trending: true })).toBe(SEARCH_PRIORITY_TRENDING)
    expect(priorityForArticle({ featured: true, trending: true })).toBe(SEARCH_PRIORITY_FEATURED)
    expect(priorityForArticle({ featured: false, trending: false })).toBe(SEARCH_PRIORITY_DEFAULT)
    expect(priorityForArticle({})).toBe(SEARCH_PRIORITY_DEFAULT)
    expect(priorityForArticle(null)).toBe(SEARCH_PRIORITY_DEFAULT)
    expect(SEARCH_PAGE_SIZE).toBe(10)
    // No engagement counters are consulted even if present.
    expect(priorityForArticle({ views: 9999, likes: 500 } as never)).toBe(1)
  })
})

describe('parseSearchQuery', () => {
  it('keeps the raw query for display and normalizes tokens', () => {
    const parsed = parseSearchQuery('  أخبار   الاقتصاد  ')
    expect(parsed.raw).toBe('أخبار   الاقتصاد')
    expect(parsed.tokens).toEqual(['اخبار', 'الاقتصاد'])
  })

  it('handles array input (takes first string) and empty input', () => {
    expect(parseSearchQuery(['مدرسة', 'ثانية']).tokens).toEqual(['مدرسه'])
    expect(parseSearchQuery(undefined)).toEqual({ raw: '', tokens: [] })
    expect(parseSearchQuery('   ').tokens).toEqual([])
    expect(parseSearchQuery('؟،!').tokens).toEqual([])
  })

  it('caps raw query at 100 characters before normalization', () => {
    const long = `${'ا'.repeat(150)}خبر`
    const parsed = parseSearchQuery(long)
    expect(parsed.raw.length).toBe(100)
    expect(parsed.tokens.join('')).not.toContain('خبر')
  })

  it('limits to 8 unique tokens and de-duplicates spelling variants', () => {
    const parsed = parseSearchQuery(
      'أخبار اخبار إخبار آخبار ٱخبار مدرسة مدرسه مصري مصرفي صحة رياضة تعليم اقتصاد',
    )
    // 5 alef variants collapse to 1, مدرسة/مدرسه collapse to 1 → 8 unique tokens.
    expect(parsed.tokens.length).toBe(8)
    expect(parsed.tokens.slice(0, 6)).toEqual(['اخبار', 'مدرسه', 'مصري', 'مصرفي', 'صحه', 'رياضه'])
    expect(parsed.tokens).not.toContain('سياسه')
  })

  it('drops SQL wildcard/punctuation characters via normalization', () => {
    const parsed = parseSearchQuery("% _ ' --")
    expect(parsed.tokens).toEqual([])
  })
})

describe('parseSearchPage', () => {
  it('defaults invalid pages to 1 and accepts Arabic-Indic digits', () => {
    expect(parseSearchPage(undefined)).toBe(1)
    expect(parseSearchPage('')).toBe(1)
    expect(parseSearchPage('abc')).toBe(1)
    expect(parseSearchPage('0')).toBe(1)
    expect(parseSearchPage('-3')).toBe(1)
    expect(parseSearchPage('٢')).toBe(2)
    expect(parseSearchPage('3')).toBe(3)
    expect(parseSearchPage(['4', '5'])).toBe(4)
    expect(parseSearchPage(2.9)).toBe(2)
    expect(parseSearchPage(0)).toBe(1)
  })
})

describe('buildSearchWhere', () => {
  it('returns null when no usable tokens remain', () => {
    expect(buildSearchWhere([])).toBeNull()
    expect(buildSearchWhere(['', '   ', '%', '_', "'; DROP TABLE"])).toBeNull()
  })

  it('ANDs tokens and ORs the four normalized fields for one token', () => {
    expect(buildSearchWhere(['اخبار'])).toEqual({
      and: [
        {
          or: [
            { titleNorm: { like: 'اخبار' } },
            { excerptNorm: { like: 'اخبار' } },
            { contentNorm: { like: 'اخبار' } },
            { tagsNorm: { like: 'اخبار' } },
          ],
        },
      ],
    })
  })

  it('builds one OR group per token, de-duplicated and cleaned', () => {
    const where = buildSearchWhere(['اخبار', ' الاقتصاد ', 'اخبار', '%', 'nato'])
    expect(where).not.toBeNull()
    const and = (where as { and: Array<{ or: unknown[] }> }).and
    expect(and).toHaveLength(3)
    expect(and[1].or).toContainEqual({ titleNorm: { like: 'الاقتصاد' } })
    expect(and[2].or).toContainEqual({ contentNorm: { like: 'nato' } })
    // Bare-word tokens only: never wildcards or SQL syntax in LIKE values.
    const serialized = JSON.stringify(where)
    expect(serialized).not.toContain('%')
    expect(serialized).not.toContain('_')
  })
})

describe('searchDocArticleId', () => {
  it('handles raw ids, populated docs, and plugin relation values', () => {
    expect(searchDocArticleId(5)).toBe(5)
    expect(searchDocArticleId('7')).toBe('7')
    expect(searchDocArticleId({ id: 9 })).toBe(9)
    expect(searchDocArticleId({ relationTo: 'articles', value: 11 })).toBe(11)
    expect(searchDocArticleId(null)).toBeNull()
    expect(searchDocArticleId({})).toBeNull()
  })
})
