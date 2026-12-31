import { describe, expect, it } from 'vitest'

import type { CategoryNode } from '../../src/lib/categories'
import { buildCategorySectionNav } from '../../src/lib/category-section-nav'
import { categoryPathFromSlugs } from '../../src/lib/urls'

const news: CategoryNode = { id: 1, title: 'أخبار', slug: 'أخبار', parent: null }
const politics: CategoryNode = { id: 2, title: 'سياسة', slug: 'سياسة', parent: 1, navOrder: 2 }
const local: CategoryNode = { id: 3, title: 'محليات', slug: 'محليات', parent: { id: 1 }, navOrder: 1 }
const sport: CategoryNode = { id: 4, title: 'رياضة', slug: 'رياضة', parent: null }
const all = [news, politics, local, sport]

const labels = (category: CategoryNode, list = all) =>
  buildCategorySectionNav(category, list).map((item) => item.label)
const active = (category: CategoryNode, list = all) =>
  buildCategorySectionNav(category, list)
    .filter((item) => item.active)
    .map((item) => item.label)

describe('category section bar', () => {
  it('lists the subcategories in admin order after "الكل"', () => {
    expect(labels(news)).toEqual(['الكل', 'محليات', 'سياسة'])
    expect(active(news)).toEqual(['الكل'])
  })

  it('keeps the same bar on a subcategory and links back to the parent', () => {
    expect(labels(politics)).toEqual(labels(news))
    expect(active(politics)).toEqual(['سياسة'])
    const items = buildCategorySectionNav(politics, all)
    expect(items[0].href).toBe(categoryPathFromSlugs(['أخبار']))
    expect(items[2].href).toBe(categoryPathFromSlugs(['أخبار', 'سياسة']))
  })

  it('shows a subcategory its own children when it has some', () => {
    const elections: CategoryNode = { id: 5, title: 'انتخابات', slug: 'انتخابات', parent: 2 }
    expect(labels(politics, [...all, elections])).toEqual(['الكل', 'انتخابات'])
  })

  it('is empty without subcategories, a missing parent or a self parent', () => {
    expect(labels(sport)).toEqual([])
    expect(labels({ ...sport, parent: 99 })).toEqual([])
    const self = { ...sport, parent: 4 }
    expect(labels(self, [self])).toEqual([])
  })
})
