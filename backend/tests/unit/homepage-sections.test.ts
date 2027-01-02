import { describe, expect, it } from 'vitest'

import { formatSectionWhen } from '../../src/features/homepage-sections/format'
import { buildHomepageSectionChips } from '../../src/features/homepage-sections/chips'
import {
  HOMEPAGE_SECTION_LAYOUTS,
  HOMEPAGE_SECTION_LAYOUT_KEYS,
  homepageSectionArticleCount,
  normalizeHomepageSectionLayout,
} from '../../src/features/homepage-sections/layouts'
import { SKETCHES } from '../../src/components/admin/LayoutSketch'
import { getCategoryChipNodes, type CategoryNode } from '../../src/lib/categories'

describe('homepage section layouts', () => {
  it('keeps the default grid, the six reference designs and the ten open story designs', () => {
    expect(HOMEPAGE_SECTION_LAYOUT_KEYS).toEqual([
      'cards',
      'featureListCards',
      'mixedMedia',
      'pressPanels',
      'videoMosaic',
      'documentary',
      'podcastCarousel',
      'storyCards',
      'storySlider',
      'cardSlider',
      'specialFile',
      'opinion',
      'storyRows',
      'longReads',
      'videoStage',
      'numberedList',
      'newsGrid',
    ])
    const labels = HOMEPAGE_SECTION_LAYOUT_KEYS.map((key) => HOMEPAGE_SECTION_LAYOUTS[key].labelAr)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('normalizes unknown/blank stored layouts to cards', () => {
    expect(normalizeHomepageSectionLayout(undefined)).toBe('cards')
    expect(normalizeHomepageSectionLayout('')).toBe('cards')
    expect(normalizeHomepageSectionLayout('legacy')).toBe('cards')
    expect(normalizeHomepageSectionLayout('videoMosaic')).toBe('videoMosaic')
  })

  it('sets article counts automatically for the new designs and keeps cards manual', () => {
    expect(homepageSectionArticleCount('cards', 4)).toBe(4)
    expect(homepageSectionArticleCount('cards', 99)).toBe(8)
    expect(homepageSectionArticleCount('featureListCards', 2)).toBe(8)
    expect(homepageSectionArticleCount('featureListCards', 8)).toBe(8)
    expect(homepageSectionArticleCount('mixedMedia', 2)).toBe(8)
    expect(homepageSectionArticleCount('pressPanels', 2)).toBe(6)
    expect(homepageSectionArticleCount('videoMosaic', 3)).toBe(5)
    expect(homepageSectionArticleCount('documentary', 2)).toBe(4)
    expect(homepageSectionArticleCount('podcastCarousel', 2)).toBe(5)
    expect(
      HOMEPAGE_SECTION_LAYOUT_KEYS.slice(1).map(
        (key) => HOMEPAGE_SECTION_LAYOUTS[key].autoItems,
      ),
    ).toEqual([8, 8, 6, 5, 4, 5, 5, 9, 8, 5, 4, 4, 5, 8, 8, 9])
  })
})

describe('homepage section design pictures', () => {
  it('draws every design for the admin picker', () => {
    for (const key of HOMEPAGE_SECTION_LAYOUT_KEYS) {
      expect(SKETCHES.sectionLayout?.[key]?.length, key).toBeGreaterThan(0)
    }
  })
})

describe('section card timestamps', () => {
  it('shows today’s time for same-day stories and a compact date otherwise', () => {
    const now = new Date('2026-12-19T13:00:00.000Z')
    expect(formatSectionWhen('2026-12-19T10:22:00.000Z', 'UTC', now)).toContain('اليوم')
    expect(formatSectionWhen('2026-12-19T10:22:00.000Z', 'UTC', now)).toContain('10:22')
    expect(formatSectionWhen('2026-12-15T10:22:00.000Z', 'UTC', now)).toBe('15 ديسمبر')
    expect(formatSectionWhen('', 'UTC', now)).toBe('')
  })
})

describe('homepage section category chips', () => {
  const children = [
    { label: 'سياسة', href: '/category/سياسة', categoryId: '2' },
    { label: 'اقتصاد', href: '/category/اقتصاد', categoryId: '3' },
  ]

  it('shows the main category plus child categories when enabled', () => {
    expect(
      buildHomepageSectionChips({
        layout: 'mixedMedia',
        categoryTitle: 'أخبار',
        categoryHref: '/category/أخبار',
        children,
        showSubcategories: true,
      }),
    ).toEqual([
      { label: 'أخبار', href: '/category/أخبار', active: true },
      { label: 'سياسة', href: '/category/سياسة', categoryId: '2' },
      { label: 'اقتصاد', href: '/category/اقتصاد', categoryId: '3' },
    ])
  })

  it('keeps the video and podcast base chips when subcategories are hidden', () => {
    expect(
      buildHomepageSectionChips({
        layout: 'videoMosaic',
        categoryTitle: 'رياضة',
        categoryHref: '/category/رياضة',
        children,
        showSubcategories: false,
      }),
    ).toEqual([
      { label: 'رياضة', href: '/category/رياضة', active: true },
      { label: 'كل الفيديوهات', href: '/category/رياضة' },
    ])
    expect(
      buildHomepageSectionChips({
        layout: 'podcastCarousel',
        categoryTitle: 'ثقافة',
        categoryHref: '/category/ثقافة',
        children,
        showSubcategories: false,
      }),
    ).toEqual([
      { label: 'ثقافة', href: '/category/ثقافة', active: true },
      { label: 'كل البودكاست', href: '/category/ثقافة' },
    ])
  })

  it('uses the all fallback only when no child chips are visible', () => {
    expect(
      buildHomepageSectionChips({
        layout: 'videoMosaic',
        categoryTitle: 'رياضة',
        categoryHref: '/category/رياضة',
        children: [],
        showSubcategories: true,
      }),
    ).toEqual([
      { label: 'رياضة', href: '/category/رياضة', active: true },
      { label: 'كل الفيديوهات', href: '/category/رياضة' },
    ])
  })

  it('hides the chip row for other designs without children or with the toggle off', () => {
    expect(
      buildHomepageSectionChips({
        layout: 'mixedMedia',
        categoryTitle: 'أخبار',
        categoryHref: '/category/أخبار',
        children: [],
        showSubcategories: true,
      }),
    ).toEqual([])
    expect(
      buildHomepageSectionChips({
        layout: 'mixedMedia',
        categoryTitle: 'أخبار',
        categoryHref: '/category/أخبار',
        children,
        showSubcategories: false,
      }),
    ).toEqual([])
  })
})

describe('homepage child-category navigation', () => {
  const all: CategoryNode[] = [
    { id: 1, title: 'أخبار', slug: 'أخبار' },
    { id: 2, title: 'سياسة', slug: 'سياسة', parent: 1 },
    { id: 3, title: 'اقتصاد', slug: 'اقتصاد', parent: 1 },
    { id: 4, title: 'أسواق', slug: 'أسواق', parent: 2 },
    { id: 5, title: 'رياضة', slug: 'رياضة' },
  ]

  it('shows direct children for a parent category', () => {
    expect(getCategoryChipNodes(1, all).map((node) => node.id)).toEqual([2, 3])
  })

  it('shows siblings when a child category has no children of its own', () => {
    expect(getCategoryChipNodes(3, all).map((node) => node.id)).toEqual([2])
    expect(getCategoryChipNodes(5, all)).toEqual([])
  })

  it('prefers the child category own children when they exist', () => {
    expect(getCategoryChipNodes(2, all).map((node) => node.id)).toEqual([4])
  })
})
