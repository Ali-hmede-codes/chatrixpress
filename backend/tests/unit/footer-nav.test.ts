import { describe, expect, it } from 'vitest'

import { FEATURE_FLAG_KEYS, type FeatureFlags } from '../../src/lib/flags'
import { buildFooterColumns } from '../../src/lib/footer-nav'

const allOn = Object.fromEntries(FEATURE_FLAG_KEYS.map((key) => [key, true])) as FeatureFlags

const base = {
  footer: null,
  categories: [
    { id: 1, slug: 'news', title: 'أخبار', navOrder: 2 },
    { id: 2, slug: 'local', title: 'محليات', parent: 1 },
    { id: 3, slug: 'sport', title: 'رياضة', navOrder: 1 },
  ],
  pages: [
    { id: 10, title: 'من نحن', slug: 'about' },
    { id: 11, title: 'صفحة حملة', slug: 'campaign' },
  ],
  flags: allOn,
  hasAuthors: true,
}

describe('automatic footer columns', () => {
  it('lists main categories in header order, then the pages, without any setup', () => {
    const columns = buildFooterColumns(base)
    expect(columns.map((column) => column.title)).toEqual(['الأقسام', 'الصفحات'])
    expect(columns[0]!.links.map((link) => link.url)).toEqual([
      '/category/sport',
      '/category/news',
    ])
    expect(columns[1]!.links.map((link) => link.url)).toEqual([
      '/about',
      '/campaign',
      '/trending',
      '/stories',
      '/authors',
    ])
  })

  it('hides manual links that repeat automatic ones and columns left empty', () => {
    const columns = buildFooterColumns({
      ...base,
      footer: {
        columns: [
          { title: 'مكرر', links: [{ label: 'رياضة', url: '/category/sport/' }] },
          {
            title: 'روابط',
            links: [
              { label: 'من نحن', url: '/about' },
              { label: 'محليات', url: '/category/news/local' },
              { label: 'غير آمن', url: 'javascript:alert(1)' },
              { label: 'شريك', url: 'https://example.com', newTab: true },
            ],
          },
        ],
      },
    })
    expect(columns.slice(2)).toEqual([
      {
        key: 'manual-1',
        title: 'روابط',
        links: [
          { label: 'محليات', url: '/category/news/local', newTab: false },
          { label: 'شريك', url: 'https://example.com', newTab: true },
        ],
      },
    ])
  })

  it('respects the switches, hidden pages and disabled features', () => {
    const columns = buildFooterColumns({
      ...base,
      hasAuthors: false,
      flags: { ...allOn, trendingPage: false, stories: false },
      footer: {
        showCategories: false,
        hiddenPages: [{ id: 11 }],
        columns: [{ title: 'روابط', links: [{ label: 'رائج', url: '/trending' }, { label: 'قصص', url: '/stories' }] }],
      },
    })
    expect(columns).toHaveLength(1)
    expect(columns[0]!.links.map((link) => link.label)).toEqual(['من نحن'])
    expect(
      buildFooterColumns({ ...base, footer: { showCategories: false, showPages: false } }),
    ).toEqual([])
  })
})
