import { describe, expect, it } from 'vitest'

import { parseHashtagInput } from '../../src/features/tags/lib/input'

describe('free-form hashtag input', () => {
  it('splits on Latin/Arabic commas, semicolons, and newlines', () => {
    expect(parseHashtagInput('اقتصاد، سياسة, رياضة; ثقافة؛ تقنية\nصحة')).toEqual([
      'اقتصاد',
      'سياسة',
      'رياضة',
      'ثقافة',
      'تقنية',
      'صحة',
    ])
  })

  it('splits a line made only of #hashtags and strips the #', () => {
    expect(parseHashtagInput('#اقتصاد #سياسة #رياضة')).toEqual([
      'اقتصاد',
      'سياسة',
      'رياضة',
    ])
  })

  it('keeps multi-word titles together and removes duplicates after Arabic normalization', () => {
    expect(parseHashtagInput('الشرق الأوسط\n#أخبار\nاخبار')).toEqual([
      'الشرق الأوسط',
      'أخبار',
    ])
  })

  it('ignores empty and non-string input', () => {
    expect(parseHashtagInput('')).toEqual([])
    expect(parseHashtagInput('  ، \n ')).toEqual([])
    expect(parseHashtagInput(null)).toEqual([])
    expect(parseHashtagInput(['اقتصاد'])).toEqual([])
  })
})
