import { describe, expect, it } from 'vitest'

import {
  buildShareLinks,
} from '../../src/features/share-buttons/lib/share'
import {
  calculateReadingTime,
  countWords,
  formatReadingTime,
  getReadingTimeLine,
} from '../../src/features/reading-time/lib/readingTime'

function docWithWords(count: number) {
  return {
    root: {
      children: [
        {
          type: 'paragraph',
          children: [{ type: 'text', text: Array.from({ length: count }, (_, i) => `كلمة${i}`).join(' ') }],
        },
        { type: 'upload', value: { id: 1, alt: 'صورة' } },
      ],
    },
  }
}

describe('reading time', () => {
  it('counts words from plain text', () => {
    expect(countWords('  كلمة   كلمة\nكلمة ')).toBe(3)
    expect(countWords('')).toBe(0)
  })

  it('calculates minutes at 200 wpm, minimum 1, ignores media nodes', () => {
    expect(calculateReadingTime(null)).toBe(1)
    expect(calculateReadingTime(docWithWords(0))).toBe(1)
    expect(calculateReadingTime(docWithWords(1))).toBe(1)
    expect(calculateReadingTime(docWithWords(200))).toBe(1)
    expect(calculateReadingTime(docWithWords(201))).toBe(2)
    expect(calculateReadingTime(docWithWords(1000))).toBe(5)
  })

  it('formats Arabic plural forms', () => {
    expect(formatReadingTime(1)).toBe('قراءة في دقيقة واحدة')
    expect(formatReadingTime(2)).toBe('قراءة في دقيقتين')
    expect(formatReadingTime(3)).toBe('قراءة في 3 دقائق')
    expect(formatReadingTime(10)).toBe('قراءة في 10 دقائق')
    expect(formatReadingTime(11)).toBe('قراءة في 11 دقيقة')
    expect(getReadingTimeLine(docWithWords(401))).toBe('قراءة في 3 دقائق')
  })
})

describe('share links', () => {
  const canonical = `https://example.com/article/12/${encodeURIComponent('خبر-عاجل')}`
  const links = buildShareLinks(canonical, 'خبر عاجل')

  it('builds direct share URLs with encoded canonical link and no SDK', () => {
    expect(links.map((l) => l.platform)).toEqual(['x', 'facebook', 'telegram', 'whatsapp'])
    const encUrl = encodeURIComponent(canonical)
    const x = links.find((l) => l.platform === 'x')
    expect(x?.href).toContain(encUrl)
    const fb = links.find((l) => l.platform === 'facebook')
    expect(fb?.href).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}`)
    for (const link of links) {
      expect(link.href.startsWith('https://')).toBe(true)
      expect(link.label.length).toBeGreaterThan(0)
    }
  })
})
