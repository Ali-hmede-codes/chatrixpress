import { describe, expect, it } from 'vitest'

import {
  fillHomepageSectionsOnRead,
  fillHomepageSectionsWithCategories,
  MAX_HOMEPAGE_SECTIONS,
  reconcileHomepageSectionExclusions,
  sortRootCategoriesForHomepageSections,
  updateHomepageSectionsOnSave,
} from '../../src/features/homepage-sections/auto'
import type { CategoryNode } from '../../src/lib/categories'

const categories: CategoryNode[] = [
  { id: 1, slug: 'news', title: 'أخبار', createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 2, slug: 'politics', title: 'سياسة', parent: 1, createdAt: '2026-01-02T00:00:00.000Z' },
  { id: 4, slug: 'culture', title: 'ثقافة', navOrder: 1, createdAt: '2026-01-05T00:00:00.000Z' },
  { id: 3, slug: 'sport', title: 'رياضة', navOrder: 2, createdAt: '2026-01-06T00:00:00.000Z' },
  { id: 5, slug: 'tech', title: 'تكنولوجيا', createdAt: '2026-01-03T00:00:00.000Z' },
  { id: 6, slug: 'health', title: 'صحة', createdAt: '2026-01-04T00:00:00.000Z' },
]

function categoryIdOf(row: unknown): string | number | null {
  if (!row || typeof row !== 'object') return null
  const category = (row as { category?: unknown }).category
  if (typeof category === 'string' || typeof category === 'number') return category
  if (category && typeof category === 'object' && 'id' in category) {
    const id = (category as { id?: unknown }).id
    return typeof id === 'string' || typeof id === 'number' ? id : null
  }
  return null
}

const mockReq = {
  payload: {
    find: async () => ({ docs: categories }),
  },
}

describe('automatic homepage category sections', () => {
  it('orders only root categories by header order and never auto-adds children', () => {
    const sorted = sortRootCategoriesForHomepageSections(categories)
    expect(sorted.map((category) => category.id)).toEqual([4, 3, 1, 5, 6])
    expect(sorted.some((category) => category.id === 2)).toBe(false)
  })

  it('appends missing categories with safe default cards settings', () => {
    const filled = fillHomepageSectionsWithCategories({
      sections: [],
      categories,
      excluded: [],
    })
    expect(filled.map(categoryIdOf)).toEqual([4, 3, 1, 5, 6])
    expect(filled.find((row) => categoryIdOf(row) === 4)).toMatchObject({
      id: 'auto-homepage-section-4',
      category: 4,
      layout: 'cards',
      limit: 4,
      showSubcategories: true,
    })
  })

  it('keeps existing custom rows and their order, and does not duplicate a category', () => {
    const custom = { id: 'custom', category: 5, layout: 'mixedMedia', limit: 2 }
    const filled = fillHomepageSectionsWithCategories({
      sections: [custom],
      categories,
      excluded: [],
    })
    expect(filled[0]).toEqual(custom)
    expect(filled.map(categoryIdOf)).toEqual([5, 4, 3, 1, 6])
  })

  it('skips excluded categories and stops at the eight-section limit', () => {
    const many: CategoryNode[] = Array.from({ length: 10 }, (_, index) => ({
      id: index + 1,
      slug: `category-${index + 1}`,
      title: `تصنيف ${index + 1}`,
      navOrder: index + 1,
      createdAt: '2026-01-01T00:00:00.000Z',
    }))
    const filled = fillHomepageSectionsWithCategories({
      sections: [],
      categories: many,
      excluded: [2, 3],
    })
    expect(filled).toHaveLength(MAX_HOMEPAGE_SECTIONS)
    expect(filled.map(categoryIdOf)).toEqual([1, 4, 5, 6, 7, 8, 9, 10])
  })
})

describe('homepage section exclusions after removing a row', () => {
  const previousSections = [{ category: 1 }, { category: 3 }, { category: 4 }]

  it('records a removed category so auto-fill cannot add it back', () => {
    expect(
      reconcileHomepageSectionExclusions({
        previousSections,
        incomingSections: [{ category: 1 }, { category: 4 }],
        previousExcluded: [],
        incomingExcluded: [],
        trackRemovals: true,
      }),
    ).toEqual([3])
  })

  it('allows clearing an exclusion and automatically adding an already present category back', () => {
    expect(
      reconcileHomepageSectionExclusions({
        previousSections: [{ category: 1 }, { category: 3 }, { category: 4 }],
        incomingSections: [{ category: 1 }, { category: 3 }, { category: 4 }],
        previousExcluded: [3, 5],
        incomingExcluded: [3, 5],
        trackRemovals: true,
      }),
    ).toEqual([5])
    expect(
      reconcileHomepageSectionExclusions({
        previousSections: [{ category: 1 }, { category: 3 }, { category: 4 }],
        incomingSections: [{ category: 1 }, { category: 3 }, { category: 4 }],
        previousExcluded: [5],
        incomingExcluded: [],
        trackRemovals: true,
      }),
    ).toEqual([])
  })

  it('does not create exclusions when automatic mode is being enabled for the first time', () => {
    expect(
      reconcileHomepageSectionExclusions({
        previousSections: [{ category: 1 }, { category: 3 }, { category: 4 }],
        incomingSections: [{ category: 1 }, { category: 3 }, { category: 4 }],
        previousExcluded: [2, 5],
        incomingExcluded: [2, 5],
        trackRemovals: false,
      }),
    ).toEqual([2, 5])
  })
})

describe('homepage automatic section hooks', () => {
  it('adds missing root sections on read and stops when automatic mode is off', async () => {
    const read = await fillHomepageSectionsOnRead({
      doc: { autoAddSections: true, sections: [{ category: 1, layout: 'cards' }] },
      req: mockReq,
    } as never)
    expect(read.sections.map(categoryIdOf)).toEqual([1, 4, 3, 5, 6])

    const disabled = await fillHomepageSectionsOnRead({
      doc: { autoAddSections: false, sections: [{ category: 1, layout: 'cards' }] },
      req: mockReq,
    } as never)
    expect(disabled.sections).toEqual([{ category: 1, layout: 'cards' }])
  })

  it('turns a removed auto-added row into a saved exclusion and can restore it', async () => {
    const previousSections = [
      { category: 1, layout: 'cards' },
      { category: 3, layout: 'cards' },
      { category: 4, layout: 'cards' },
      { category: 6, layout: 'cards' },
      { id: 'auto-homepage-section-5', category: 5, layout: 'cards' },
    ]
    const saved = await updateHomepageSectionsOnSave({
      data: {
        autoAddSections: true,
        excludedSectionCategories: [],
        sections: previousSections.slice(0, 4),
      },
      originalDoc: {
        autoAddSections: true,
        excludedSectionCategories: [],
        sections: previousSections,
      },
      req: mockReq,
    } as never)
    expect(saved.excludedSectionCategories).toEqual([5])
    expect(saved.sections.map(categoryIdOf)).toEqual([1, 3, 4, 6])

    const readWhileExcluded = await fillHomepageSectionsOnRead({
      doc: saved,
      req: mockReq,
    } as never)
    expect(readWhileExcluded.sections.map(categoryIdOf)).toEqual([1, 3, 4, 6])

    const restored = await updateHomepageSectionsOnSave({
      data: {
        autoAddSections: true,
        excludedSectionCategories: [],
        sections: saved.sections,
      },
      originalDoc: readWhileExcluded,
      req: mockReq,
    } as never)
    expect(restored.excludedSectionCategories).toEqual([])
    expect(restored.sections.map(categoryIdOf)).toEqual([1, 3, 4, 6, 5])
  })
})
