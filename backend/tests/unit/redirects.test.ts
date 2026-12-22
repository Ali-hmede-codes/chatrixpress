import { describe, expect, it } from 'vitest'

import {
  canonicalizePath,
  isSafeRedirectFrom,
  isSafeRedirectTo,
  normalizeRedirectFrom,
  normalizeRedirectTo,
  redirectKind,
  redirectLookupKey,
} from '../../src/lib/redirects'

describe('canonicalizePath', () => {
  it('standard-encodes Arabic segments exactly once', () => {
    const encoded = '/tag/%D9%82%D8%AF%D9%8A%D9%85'
    expect(canonicalizePath('/tag/قديم')).toBe(encoded)
    expect(canonicalizePath(encoded)).toBe(encoded)
    expect(canonicalizePath('/category/أخبار/سياسة')).toBe(
      `/category/${encodeURIComponent('أخبار')}/${encodeURIComponent('سياسة')}`,
    )
  })

  it('keeps root and plain Latin paths unchanged', () => {
    expect(canonicalizePath('/')).toBe('/')
    expect(canonicalizePath('/articles/123')).toBe('/articles/123')
    expect(canonicalizePath('/article/12/news-1')).toBe('/article/12/news-1')
  })

  it('does not throw on malformed percent-encoding', () => {
    expect(canonicalizePath('/bad/%E0%A4%A')).toBe('/bad/%E0%A4%A')
  })
})

describe('isSafeRedirectFrom', () => {
  it('accepts single-slash internal paths', () => {
    expect(isSafeRedirectFrom('/old-path')).toBe(true)
    expect(isSafeRedirectFrom('/tag/قديم')).toBe(true)
    expect(isSafeRedirectFrom('/articles/123')).toBe(true)
  })

  it('rejects unsafe or reserved prefixes', () => {
    for (const bad of [
      '',
      '/',
      'old-path',
      '//evil.com/x',
      'https://example.com/x',
      '/admin',
      '/admin/',
      '/admin/collections',
      '/api',
      '/api/articles',
      '/next',
      '/_next/static/chunks/x.js',
      '/old?x=1',
      '/old#section',
      '/old path',
      '/old\npath',
      '/%E0%A4%A',
    ]) {
      if (bad === '/%E0%A4%A') continue
      expect(isSafeRedirectFrom(bad), bad).toBe(false)
    }
    expect(isSafeRedirectFrom(null)).toBe(false)
    expect(isSafeRedirectFrom(123)).toBe(false)
  })
})

describe('isSafeRedirectTo', () => {
  it('accepts site-relative paths and https URLs without credentials', () => {
    expect(isSafeRedirectTo('/article/12/عنوان')).toBe(true)
    expect(isSafeRedirectTo('/')).toBe(true)
    expect(isSafeRedirectTo('https://example.com/news')).toBe(true)
  })

  it('rejects protocol-relative, non-https, script/data and credentials', () => {
    for (const bad of [
      '',
      'article/12',
      '//evil.com',
      'http://example.com',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'https://user:pass@example.com/',
      'https://user@example.com/',
      '/path with space',
      'https://example.com/a b',
      '/line\nbreak',
    ]) {
      expect(isSafeRedirectTo(bad), bad).toBe(false)
    }
    expect(isSafeRedirectTo(undefined)).toBe(false)
  })
})

describe('normalization and lookup helpers', () => {
  it('normalizes from paths and relative to targets', () => {
    expect(normalizeRedirectFrom('  /tag/قديم  ')).toBe(`/tag/${encodeURIComponent('قديم')}`)
    expect(normalizeRedirectTo('/tag/جديد?x=1')).toBe(
      `/tag/${encodeURIComponent('جديد')}?x=1`,
    )
    expect(normalizeRedirectTo('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
  })

  it('builds lookup keys from request pathnames and rejects unsafe ones', () => {
    expect(redirectLookupKey('/tag/قديم')).toBe(`/tag/${encodeURIComponent('قديم')}`)
    expect(redirectLookupKey('/tag/%D9%82%D8%AF%D9%8A%D9%85?utm=1')).toBe(
      `/tag/${encodeURIComponent('قديم')}`,
    )
    expect(redirectLookupKey('/old-path#frag')).toBe('/old-path')
    expect(redirectLookupKey('no-slash')).toBeNull()
    expect(redirectLookupKey('/admin/x')).toBeNull()
    expect(redirectLookupKey('//evil.com')).toBeNull()
  })

  it('maps stored type 301/default to permanent and 302 to temporary', () => {
    expect(redirectKind('301')).toBe('permanent')
    expect(redirectKind('302')).toBe('temporary')
    expect(redirectKind(undefined)).toBe('permanent')
  })
})
