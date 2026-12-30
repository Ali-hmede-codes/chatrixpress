import { describe, expect, it } from 'vitest'

import {
  getCategoryAndDescendantIds as getDescendantCategoryIds,
  getCategorySlugPath,
  wouldCreateCategoryCycle,
} from '../../src/lib/categories'
import {
  AUTHORS_INDEX_PATH,
  absoluteMediaUrl,
  absoluteUrl,
  articleIdFromSegment,
  articlePath,
  articleShortPath,
  authorPagePath,
  authorPath,
  categoryPagePath,
  categoryPath,
  encodeSegment,
  getServerUrl,
  pagePath,
  pickMediaSize,
  relativeMediaUrl,
  searchPath,
  tagPagePath,
  tagPath,
  trendingPath,
} from '../../src/lib/urls'

const BASE = 'https://example.com'

describe('canonical URL builders', () => {
  it('normalizes the server URL', () => {
    expect(getServerUrl('https://example.com/')).toBe('https://example.com')
    expect(getServerUrl('  https://example.com/// ')).toBe('https://example.com')
    expect(getServerUrl(undefined)).toBe('http://localhost:3000')
  })

  it('builds absolute URLs without double slashes', () => {
    expect(absoluteUrl('/', BASE)).toBe('https://example.com/')
    expect(absoluteUrl('/article/1/خبر', BASE)).toBe('https://example.com/article/1/خبر')
    expect(absoluteUrl('article/1', BASE)).toBe('https://example.com/article/1')
    expect(absoluteUrl('/article/1', `${BASE}/`)).toBe('https://example.com/article/1')
    expect(absoluteUrl('https://other.example/x', BASE)).toBe('https://other.example/x')
  })

  it('percent-encodes Arabic article slugs', () => {
    expect(articlePath({ id: 1234, slug: 'عنوان-الخبر' })).toBe(
      '/article/1234/%D8%B9%D9%86%D9%88%D8%A7%D9%86-%D8%A7%D9%84%D8%AE%D8%A8%D8%B1',
    )
    expect(articlePath({ id: 7 })).toBe('/article/7')
    expect(articleShortPath(1234)).toBe('/1234')
    expect(['186', '0186', '0', '-5', '1.5', '18a', 'about'].map(articleIdFromSegment)).toEqual([
      '186', '186', null, null, null, null, null,
    ])
    expect(
      absoluteUrl(articlePath({ id: 1234, slug: 'أخبار-اليوم' }), BASE),
    ).toBe(
      `https://example.com/article/1234/${encodeURIComponent('أخبار-اليوم')}`,
    )
  })

  it('builds nested category paths and pagination', () => {
    const all = [
      { id: 1, slug: 'أخبار', parent: null, title: 'أخبار' },
      { id: 2, slug: 'سياسة', parent: 1, title: 'سياسة' },
      { id: 3, slug: 'الشرق-الأوسط', parent: 2, title: 'الشرق الأوسط' },
    ]
    const leaf = all[2]
    expect(getCategorySlugPath(leaf, all)).toEqual([
      'أخبار',
      'سياسة',
      'الشرق-الأوسط',
    ])
    expect(categoryPath(leaf, all)).toBe(
      `/category/${encodeURIComponent('أخبار')}/${encodeURIComponent('سياسة')}/${encodeURIComponent('الشرق-الأوسط')}`,
    )
    expect(categoryPagePath(leaf, 1, all)).toBe(categoryPath(leaf, all))
    expect(categoryPagePath(leaf, 2, all)).toBe(`${categoryPath(leaf, all)}/page/2`)
  })

  it('builds canonical Arabic author paths and pagination', () => {
    expect(AUTHORS_INDEX_PATH).toBe('/authors')
    expect(authorPath({ id: 2, name: 'سارة الحربي' })).toBe(
      `/author/2/${encodeURIComponent('سارة-الحربي')}`,
    )
    expect(authorPagePath({ id: 2, name: 'سارة الحربي' }, 1)).toBe(
      authorPath({ id: 2, name: 'سارة الحربي' }),
    )
    expect(authorPagePath({ id: 2, name: 'سارة الحربي' }, 2)).toBe(
      `${authorPath({ id: 2, name: 'سارة الحربي' })}/page/2`,
    )
  })

  it('handles category parent references as objects and cycles safely', () => {
    const all = [
      { id: 1, slug: 'a', parent: { id: 2 } },
      { id: 2, slug: 'b', parent: { id: 1 } },
    ]
    const path = getCategorySlugPath(all[0], all)
    expect(path.length).toBeLessThanOrEqual(2)
    expect(path).toContain('a')
    expect(getDescendantCategoryIds(1, all).sort()).toEqual([1, 2])
  })

  it('detects category cycles', () => {
    const all = [
      { id: 1, slug: 'a', parent: null },
      { id: 2, slug: 'b', parent: 1 },
    ]
    expect(wouldCreateCategoryCycle(1, 1, all)).toBe(true)
    expect(wouldCreateCategoryCycle(1, 2, all)).toBe(true)
    expect(wouldCreateCategoryCycle(2, 1, all)).toBe(false)
    expect(wouldCreateCategoryCycle(1, null, all)).toBe(false)
  })

  it('builds tag paths and pagination', () => {
    expect(tagPath('اقتصاد')).toBe(`/tag/${encodeURIComponent('اقتصاد')}`)
    expect(tagPagePath('اقتصاد', 1)).toBe(tagPath('اقتصاد'))
    expect(tagPagePath('اقتصاد', 3)).toBe(
      `${tagPath('اقتصاد')}/page/3`,
    )
  })

  it('builds trending, page and search paths', () => {
    expect(trendingPath()).toBe('/trending')
    expect(trendingPath(1)).toBe('/trending')
    expect(trendingPath(2)).toBe('/trending/page/2')
    expect(pagePath({ slug: 'من-نحن' })).toBe(`/${encodeURIComponent('من-نحن')}`)
    expect(pagePath('about')).toBe('/about')
    expect(searchPath()).toBe('/search')
    expect(searchPath('أخبار الاقتصاد')).toBe(
      `/search?q=${encodeURIComponent('أخبار الاقتصاد')}`,
    )
    expect(searchPath('أخبار', 2)).toBe('/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1&page=2')
  })

  it('normalizes media URLs and builds absolute media URLs', () => {
    expect(relativeMediaUrl('https://example.com/api/media/file/a.jpg')).toBe('/api/media/file/a.jpg')
    expect(relativeMediaUrl('api/media/file/a.jpg')).toBe('/api/media/file/a.jpg')
    expect(relativeMediaUrl(null)).toBeNull()

    const media = {
      url: 'https://example.com/api/media/file/cover.jpg',
      width: 2000,
      height: 1200,
      sizes: {
        og: {
          url: 'https://example.com/api/media/file/cover-1200x630.jpg',
          width: 1200,
          height: 630,
        },
      },
    }
    expect(absoluteMediaUrl(media, 'og', BASE)).toBe(
      'https://example.com/api/media/file/cover-1200x630.jpg',
    )
    expect(absoluteMediaUrl(media, 'original', BASE)).toBe(
      'https://example.com/api/media/file/cover.jpg',
    )
    expect(pickMediaSize(media, 'og', BASE)).toEqual({
      url: 'https://example.com/api/media/file/cover-1200x630.jpg',
      width: 1200,
      height: 630,
    })
    expect(pickMediaSize(media, 'missing', BASE)).toEqual({
      url: 'https://example.com/api/media/file/cover.jpg',
      width: 2000,
      height: 1200,
    })
    expect(absoluteMediaUrl(null, 'og', BASE)).toBeNull()
  })
})
