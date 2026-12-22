import { describe, expect, it } from 'vitest'

import {
  selectHomepageLeadStories,
  selectHomepageTopArticles,
} from '../../src/features/homepage-top/lead'
import {
  HOMEPAGE_TOP_LAYOUT_KEYS,
  normalizeHomepageTopLayout,
} from '../../src/features/homepage-top/layouts'

describe('homepage top layout', () => {
  it('defaults to the reference lead-list design and keeps the classic option', () => {
    expect(HOMEPAGE_TOP_LAYOUT_KEYS).toEqual(['classic', 'leadListCards'])
    expect(normalizeHomepageTopLayout(undefined)).toBe('leadListCards')
    expect(normalizeHomepageTopLayout('')).toBe('leadListCards')
    expect(normalizeHomepageTopLayout('classic')).toBe('classic')
    expect(normalizeHomepageTopLayout('leadListCards')).toBe('leadListCards')
    expect(normalizeHomepageTopLayout('legacy')).toBe('leadListCards')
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
