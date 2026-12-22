import { describe, expect, it } from 'vitest'

import { isSafeLinkUrl, lexicalToPlainText } from '../../src/lib/lexical'

describe('lexicalToPlainText', () => {
  it('extracts text from paragraphs, headings, lists and quotes', () => {
    const state = {
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'أخبار' },
              { type: 'text', text: ' الاقتصاد', format: 1 },
            ],
          },
          {
            type: 'heading',
            tag: 'h2',
            children: [{ type: 'text', text: 'تفاصيل' }],
          },
          {
            type: 'list',
            listType: 'bullet',
            children: [
              {
                type: 'listitem',
                children: [{ type: 'text', text: 'أولاً' }],
              },
              {
                type: 'listitem',
                children: [
                  { type: 'text', text: 'ثانياً' },
                  { type: 'linebreak' },
                  { type: 'text', text: 'سطر جديد' },
                ],
              },
            ],
          },
          {
            type: 'quote',
            children: [{ type: 'text', text: 'اقتباس' }],
          },
        ],
      },
    }
    const text = lexicalToPlainText(state)
    expect(text).toBe('أخبار الاقتصاد تفاصيل أولاً ثانياً سطر جديد اقتباس')
  })

  it('ignores non-text decoration and unknown nodes safely', () => {
    const state = {
      root: {
        children: [
          { type: 'paragraph', children: [{ type: 'text', text: 'مرحبا' }] },
          { type: 'horizontalrule' },
          { type: 'paragraph', children: [{ type: 'text', text: 'بالعالم' }] },
          null,
          { type: 'upload', value: { id: 1 } },
        ],
      },
    }
    expect(lexicalToPlainText(state)).toBe('مرحبا بالعالم')
  })

  it('handles empty and missing values', () => {
    expect(lexicalToPlainText(null)).toBe('')
    expect(lexicalToPlainText(undefined)).toBe('')
    expect(lexicalToPlainText({})).toBe('')
    expect(lexicalToPlainText({ root: { children: [] } })).toBe('')
  })

  it('accepts a root node directly and caps length', () => {
    const root = {
      type: 'root',
      children: [{ type: 'paragraph', children: [{ type: 'text', text: 'ا'.repeat(100) }] }],
    }
    expect(lexicalToPlainText(root, 10)).toBe('ا'.repeat(10))
    expect(lexicalToPlainText(root)).toHaveLength(100)
  })
})

describe('isSafeLinkUrl', () => {
  it('accepts http, https, mailto and site-relative paths', () => {
    expect(isSafeLinkUrl('https://example.com/news')).toBe(true)
    expect(isSafeLinkUrl('http://example.com')).toBe(true)
    expect(isSafeLinkUrl('mailto:editor@example.com')).toBe(true)
    expect(isSafeLinkUrl('/article/12/خبر')).toBe(true)
    expect(isSafeLinkUrl('/search?q=أخبار')).toBe(true)
  })

  it('rejects unsafe schemes and protocol-relative urls', () => {
    expect(isSafeLinkUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeLinkUrl('JavaScript:alert(1)')).toBe(false)
    expect(isSafeLinkUrl('data:text/html,<script>')).toBe(false)
    expect(isSafeLinkUrl('vbscript:msgbox(1)')).toBe(false)
    expect(isSafeLinkUrl('//evil.example/x')).toBe(false)
    expect(isSafeLinkUrl('ftp://example.com/file')).toBe(false)
    expect(isSafeLinkUrl('tel:123')).toBe(false)
    expect(isSafeLinkUrl('')).toBe(false)
    expect(isSafeLinkUrl('not a url')).toBe(false)
    expect(isSafeLinkUrl(null)).toBe(false)
    expect(isSafeLinkUrl('java\nscript:alert(1)')).toBe(false)
  })
})
