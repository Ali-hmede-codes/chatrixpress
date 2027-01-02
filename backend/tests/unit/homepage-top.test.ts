import { describe, expect, it } from 'vitest'

import {
  homepageColumnsPoolSize,
  isLargeSideStory,
  largeMiddleIndex,
  leadingBreakingCount,
  middleArticleCount,
  selectSideColumns,
  sideColumnLength,
} from '../../src/features/homepage-top/columns'
import {
  selectHomepageLeadStories,
  selectHomepageTopArticles,
} from '../../src/features/homepage-top/lead'
import {
  HOMEPAGE_TOP_LAYOUT_KEYS,
  normalizeHomepageTopLayout,
} from '../../src/features/homepage-top/layouts'

describe('homepage top layout', () => {
  it('defaults to the three-column design and keeps the older options', () => {
    expect(HOMEPAGE_TOP_LAYOUT_KEYS).toEqual(['threeColumns', 'leadListCards', 'classic'])
    expect(normalizeHomepageTopLayout(undefined)).toBe('threeColumns')
    expect(normalizeHomepageTopLayout('')).toBe('threeColumns')
    expect(normalizeHomepageTopLayout('classic')).toBe('classic')
    expect(normalizeHomepageTopLayout('leadListCards')).toBe('leadListCards')
    expect(normalizeHomepageTopLayout('legacy')).toBe('threeColumns')
  })

  it('automatically picks the newest articles from every category', () => {
    const latest = [1, 2, 3, 4, 5, 6].map((id) => ({ id, title: `خبر ${id}` }))
    const { main, secondary } = selectHomepageLeadStories(latest, [], 4)
    expect(main?.id).toBe(1)
    expect(secondary.map((article) => article.id)).toEqual([2, 3, 4, 5])
  })

  it('avoids repeating an active breaking lead in the main/secondary slots', () => {
    const latest = [1, 2, 3, 4, 5, 6].map((id) => ({ id, title: `خبر ${id}` }))
    const { main, secondary } = selectHomepageLeadStories(latest, ['1', 3], 4)
    expect(main?.id).toBe(2)
    expect(secondary.map((article) => article.id)).toEqual([4, 5, 6])
    expect(selectHomepageLeadStories(latest, [1, 2, 3, 4, 5, 6]).main?.id).toBe(1)
    expect(selectHomepageLeadStories([], []).main).toBeNull()
  })

  it('fills the top lead list up to eight unique articles', () => {
    const latest = Array.from({ length: 10 }, (_, index) => ({
      id: index + 1,
      title: `خبر ${index + 1}`,
    }))
    const { main, secondary } = selectHomepageLeadStories(latest, [], 4)
    expect(selectHomepageTopArticles(main, secondary, latest, 8).map((item) => item.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ])
    expect(selectHomepageTopArticles(null, [], latest)).toEqual([])
  })
})

describe('three-column homepage top', () => {
  const articles = Array.from({ length: 60 }, (_, index) => ({ id: index + 1 }))

  it('repeats large, two rows, large, four rows in a side column', () => {
    const large = Array.from({ length: 9 }, (_, index) => isLargeSideStory(index))
    expect(large).toEqual([true, false, false, true, false, false, false, false, true])
  })

  it('shows one large story in the middle list, after four rows and only with a picture', () => {
    expect(largeMiddleIndex([true, true, true, true])).toBe(-1)
    expect(largeMiddleIndex([true, true, true, true, false, true, true])).toBe(5)
  })

  it('counts only the breaking news that opens the list', () => {
    const list = (...flags: boolean[]) => flags.map((breaking) => ({ breaking }))
    expect(leadingBreakingCount([])).toBe(0)
    expect(leadingBreakingCount(list(false, true))).toBe(0)
    expect(leadingBreakingCount(list(true, true, false, true))).toBe(2)
    expect(leadingBreakingCount(list(true, true))).toBe(2)
  })

  it('makes the side columns longer when the middle is longer', () => {
    const lengths = [0, 3, 5, 8, 12].map(sideColumnLength)
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b))
    expect(lengths[0]).toBeGreaterThan(0)
  })

  it('uses the full limit with enough articles and shares out a short supply', () => {
    for (const limit of [3, 8, 12]) {
      const available = homepageColumnsPoolSize(limit) - 1
      expect(middleArticleCount(available, limit)).toBe(limit)
    }
    const count = middleArticleCount(19, 8)
    expect(count).toBeLessThan(8)
    expect(count + 2 * sideColumnLength(count)).toBeLessThanOrEqual(19)
    expect(middleArticleCount(0, 8)).toBe(3)
  })

  it('takes fewer articles and longer sides when headlines fill the middle', () => {
    expect(middleArticleCount(60, 8, 3)).toBe(5)
    expect(middleArticleCount(60, 8, 8)).toBe(3)
    expect(middleArticleCount(19, 8, 4)).toBeLessThanOrEqual(middleArticleCount(19, 8))
    expect(sideColumnLength(4, 1)).toBeGreaterThanOrEqual(sideColumnLength(4))
  })

  it('deals the unused stories to both sides without repeating one', () => {
    const { first, second } = selectSideColumns(articles, [1, '2', 3], 3)
    expect(first.slice(0, 2).map(({ id }) => id)).toEqual([4, 6])
    expect(second.slice(0, 2).map(({ id }) => id)).toEqual([5, 7])
    expect(first).toHaveLength(sideColumnLength(3))
    expect(second).toHaveLength(sideColumnLength(3))
    const ids = [...first, ...second].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(selectSideColumns([{ id: 1 }], [1], 3)).toEqual({ first: [], second: [] })
  })
})
