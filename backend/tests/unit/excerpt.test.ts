import { describe, expect, it } from 'vitest'

import { deriveAutoExcerpt } from '../../src/lib/excerpt'

const content = (text: string) => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [{ type: 'text', text }],
      },
    ],
  },
})

describe('automatic article excerpt', () => {
  it('derives a collapsed summary and adds one ellipsis when truncated', () => {
    expect(deriveAutoExcerpt(content('  خبر   أول\nوخبر ثانٍ  '))).toBe('خبر أول وخبر ثانٍ')
    const long = deriveAutoExcerpt(content('كلمة '.repeat(200)), 40)
    expect(Array.from(long)).toHaveLength(40)
    expect(long.endsWith('…')).toBe(true)
  })

  it('returns an empty string for empty content', () => {
    expect(deriveAutoExcerpt(null)).toBe('')
    expect(deriveAutoExcerpt({ root: { children: [] } })).toBe('')
  })
})
