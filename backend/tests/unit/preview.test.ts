import { describe, expect, it } from 'vitest'

import { parseTagSlugParam } from '../../src/features/tags/lib/urls'
import {
  buildPreviewUrl,
  parsePreviewTarget,
  previewSecretMatches,
  safePreviewExitPath,
} from '../../src/lib/preview'
import { decodeRouteSegment } from '../../src/lib/route-segment'
import { articlePath } from '../../src/lib/urls'

describe('preview secret and URL helpers', () => {
  it('requires both the configured and provided secret', () => {
    expect(previewSecretMatches('secret', 'secret')).toBe(true)
    expect(previewSecretMatches('wrong', 'secret')).toBe(false)
    expect(previewSecretMatches('', '')).toBe(false)
    expect(previewSecretMatches(null, 'secret')).toBe(false)
    expect(previewSecretMatches('secret', undefined)).toBe(false)
  })

  it('builds an encoded same-origin preview URL and refuses without a secret', () => {
    const url = buildPreviewUrl('/article/12/أخبار-اليوم', 'sec ret&more')
    expect(url).toBe(
      '/next/preview?secret=sec%20ret%26more&path=%2Farticle%2F12%2F%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1-%D8%A7%D9%84%D9%8A%D9%88%D9%85',
    )
    expect(buildPreviewUrl('/article/12', '')).toBeNull()
    expect(buildPreviewUrl('https://evil.example/x', 'secret')).toBeNull()
  })
})

describe('preview target parsing', () => {
  it('accepts article paths and static page slugs only', () => {
    expect(parsePreviewTarget('/article/12')).toEqual({ kind: 'article', id: '12' })
    expect(parsePreviewTarget('/article/12/أخبار-اليوم')).toEqual({ kind: 'article', id: '12' })
    expect(parsePreviewTarget('/article/12/encoded-%D8%B9%D9%86%D9%88%D8%A7%D9%86')).toEqual({
      kind: 'article',
      id: '12',
    })
    expect(parsePreviewTarget('/about')).toEqual({ kind: 'page', slug: 'about' })
    expect(parsePreviewTarget('/سياسة-الخصوصية')).toEqual({
      kind: 'page',
      slug: 'سياسة-الخصوصية',
    })
  })

  it('rejects malformed, external, protocol-relative, and query-bearing paths', () => {
    for (const value of [
      '',
      'https://example.com/article/1',
      '//example.com/x',
      '/\\example.com/x',
      '/article/0',
      '/article/012',
      '/article/abc',
      '/category/أخبار/سياسة',
      '/article/12?x=1',
      '/article/12#x',
      '/%E0%A4%A',
      null,
    ]) {
      expect(parsePreviewTarget(value)).toBeNull()
    }
  })

  it('validates preview-exit redirect paths without allowing open redirects', () => {
    expect(safePreviewExitPath('/article/12/أخبار')).toBe(
      `/article/12/${encodeURIComponent('أخبار')}`,
    )
    expect(safePreviewExitPath('/search?q=اقتصاد')).toBe('/search?q=%D8%A7%D9%82%D8%AA%D8%B5%D8%A7%D8%AF')
    for (const value of ['https://evil.example', '//evil.example', '/\\evil', 'javascript:alert(1)', null]) {
      expect(safePreviewExitPath(value)).toBe('/')
    }
  })
})

describe('encoded route params (Next 16 Arabic URL behavior)', () => {
  it('decodes percent-encoded Arabic segments once', () => {
    const slug = 'أخبار-الاقتصاد-اليوم'
    const encoded = encodeURIComponent(slug)
    const decoded = decodeRouteSegment(encoded)
    expect(decoded).toBe(slug)
    expect(articlePath({ id: 12, slug: decoded })).toBe(`/article/12/${encoded}`)
    expect(parseTagSlugParam(encoded)).toBe(slug)
    expect(parseTagSlugParam(decoded)).toBe(slug)
  })

  it('returns null for malformed encoding and empty tag params', () => {
    expect(decodeRouteSegment('%E0%A4%A')).toBeNull()
    expect(parseTagSlugParam('%E0%A4%A')).toBeNull()
    expect(parseTagSlugParam('')).toBeNull()
  })
})
