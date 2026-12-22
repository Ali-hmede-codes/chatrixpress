import { describe, expect, it } from 'vitest'

import {
  buildHeaderCategoryNavigation,
  buildHeaderNavigation,
  normalizeHeaderPath,
  sortCategoriesForNav,
} from '../../src/lib/header-nav'
import { categoryPathFromSlugs } from '../../src/lib/urls'

type CategoryInput = {
  id: number
  title: string
  slug: string
  parent?: number | null
  navOrder?: number | null
  createdAt?: string
}

function category(input: CategoryInput) {
  return {
    id: input.id,
    title: input.title,
    slug: input.slug,
    parent: input.parent ?? null,
    navOrder: input.navOrder ?? null,
    createdAt: input.createdAt ?? '2026-01-01T00:00:00.000Z',
  }
}

describe('category header navigation', () => {
  it('sorts categories by admin order, then creation time', () => {
    const categories = [
      category({ id: 1, title: 'أخبار', slug: 'أخبار', createdAt: '2026-01-01T00:00:00Z' }),
      category({ id: 2, title: 'اقتصاد', slug: 'اقتصاد', navOrder: 2 }),
      category({ id: 3, title: 'رياضة', slug: 'رياضة', navOrder: 1 }),
      category({ id: 4, title: 'ثقافة', slug: 'ثقافة', createdAt: '2026-01-02T00:00:00Z' }),
    ]
    expect(sortCategoriesForNav(categories).map((item) => item.title)).toEqual([
      'رياضة',
      'اقتصاد',
      'أخبار',
      'ثقافة',
    ])
  })

  it('caps the visible roots at eight and puts the rest in المزيد', () => {
    const categories = Array.from({ length: 10 }, (_, index) =>
      category({
        id: index + 1,
        title: `قسم ${index + 1}`,
        slug: `قسم-${index + 1}`,
        navOrder: index + 1,
        createdAt: `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00Z`,
      }),
    )
    const result = buildHeaderCategoryNavigation(categories)
    expect(result.top).toHaveLength(8)
    expect(result.more).toHaveLength(2)
    expect(result.top[0].label).toBe('قسم 1')
    expect(result.more.map((item) => item.label)).toEqual(['قسم 9', 'قسم 10'])
  })

  it('builds nested children with encoded category URLs and child order', () => {
    const categories = [
      category({ id: 1, title: 'أخبار', slug: 'أخبار' }),
      category({ id: 2, title: 'سياسة', slug: 'سياسة', parent: 1, navOrder: 2 }),
      category({ id: 3, title: 'اقتصاد', slug: 'اقتصاد', parent: 1, navOrder: 1 }),
    ]
    const result = buildHeaderCategoryNavigation(categories)
    expect(result.top[0].url).toBe(categoryPathFromSlugs(['أخبار']))
    expect(result.top[0].children.map((item) => item.label)).toEqual(['اقتصاد', 'سياسة'])
    expect(result.top[0].children[0].url).toBe(categoryPathFromSlugs(['أخبار', 'اقتصاد']))
  })

  it('merges manual links with categories, removes duplicate category links and honors position', () => {
    const categories = [
      category({ id: 1, title: 'أخبار', slug: 'أخبار' }),
      category({ id: 2, title: 'سياسة', slug: 'سياسة', parent: 1 }),
    ]
    const manualItems = [
      { label: 'الرئيسية', url: '/' },
      { label: 'أخبار', url: '/category/أخبار' },
      { label: 'من نحن', url: '/about' },
    ]
    expect(normalizeHeaderPath('/category/%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1/')).toBe('/category/أخبار')
    expect(
      buildHeaderNavigation({
        categories,
        manualItems,
        showCategories: true,
        categoriesPosition: 'after',
      }).map((item) => item.label),
    ).toEqual(['الرئيسية', 'من نحن', 'أخبار'])
    expect(
      buildHeaderNavigation({
        categories,
        manualItems,
        showCategories: true,
        categoriesPosition: 'before',
      }).map((item) => item.label),
    ).toEqual(['أخبار', 'الرئيسية', 'من نحن'])
    expect(
      buildHeaderNavigation({
        categories,
        manualItems,
        showCategories: true,
        categoriesPosition: 'only',
      }).map((item) => item.label),
    ).toEqual(['أخبار'])
    expect(
      buildHeaderNavigation({
        categories,
        manualItems,
        showCategories: false,
        categoriesPosition: 'after',
      }).map((item) => item.label),
    ).toEqual(['الرئيسية', 'أخبار', 'من نحن'])
  })
})
