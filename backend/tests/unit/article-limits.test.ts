import { describe, expect, it } from 'vitest'

import {
  ARTICLE_TEXT_LIMITS,
  arabicCharacters,
  findTextLimitErrors,
  measureText,
} from '../../src/lib/article-limits'
import { AUTO_EXCERPT_MAX_LENGTH } from '../../src/lib/excerpt'

const long = 'ا'.repeat(ARTICLE_TEXT_LIMITS.title + 5)
const fits = 'ا'.repeat(ARTICLE_TEXT_LIMITS.title)

describe('article text limits', () => {
  it('measures whole characters and returns the extra text', () => {
    expect(measureText('😀😀', 2)).toEqual({ length: 2, over: 0, excess: '' })
    expect(measureText('abcdef', 4)).toEqual({ length: 6, over: 2, excess: 'ef' })
    expect(measureText(null, 4)).toEqual({ length: 0, over: 0, excess: '' })
  })

  it('writes the Arabic counted noun', () => {
    expect([1, 2, 5, 27, 60, 100, 200].map(arabicCharacters)).toEqual([
      'حرف واحد', 'حرفين', '5 أحرف', '27 حرفًا', '60 حرفًا', '100 حرف', '200 حرف',
    ])
  })

  it('accepts text at the limit and reports the box above it', () => {
    expect(findTextLimitErrors({ title: fits }, {})).toEqual([])
    const errors = findTextLimitErrors({ title: long, excerpt: 'ب'.repeat(201) }, {})
    expect(errors.map((error) => error.path)).toEqual(['title', 'excerpt'])
    expect(errors[0].message).toContain('احذف 5 أحرف')
  })

  it('accepts untouched live text but not a long draft or a new long text', () => {
    expect(findTextLimitErrors({ featured: true }, { _status: 'published', title: long })).toEqual([])
    expect(findTextLimitErrors({ title: long }, { _status: 'published', title: long })).toEqual([])
    expect(findTextLimitErrors({ title: `${long}x` }, { _status: 'published', title: long })).toHaveLength(1)
    expect(findTextLimitErrors({ title: long }, { _status: 'draft', title: long })).toHaveLength(1)
  })

  it('leaves room for the automatic excerpt', () => {
    expect(AUTO_EXCERPT_MAX_LENGTH).toBeLessThanOrEqual(ARTICLE_TEXT_LIMITS.excerpt)
  })
})
