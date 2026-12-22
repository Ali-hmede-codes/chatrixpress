import { describe, expect, it } from 'vitest'

import {
  isValidSlug,
  normalizeArabic,
  parsePageNumber,
  slugifyArabic,
  toWesternDigits,
  tokenizeQuery,
} from '../../src/lib/arabic'

describe('normalizeArabic', () => {
  it('treats all alef forms the same', () => {
    const forms = ['أخبار', 'اخبار', 'إخبار', 'آخبار', 'ٱخبار']
    for (const form of forms) expect(normalizeArabic(form)).toBe('اخبار')
  })

  it('matches the required equivalence pairs', () => {
    const pairs: Array<[string, string]> = [
      ['أخبار', 'اخبار'],
      ['إسلام', 'اسلام'],
      ['آثار', 'اثار'],
      ['ٱقتصاد', 'اقتصاد'],
      ['مدرسة', 'مدرسه'],
      ['مصرى', 'مصري'],
      ['مُدَرِّس', 'مدرس'],
      ['مـــدرس', 'مدرس'],
      ['١٢٣', '123'],
      ['NATO', 'nato'],
      ['صحة الطفل', 'صحه   الطفل!'],
    ]
    for (const [a, b] of pairs) {
      expect(normalizeArabic(a)).toBe(normalizeArabic(b))
    }
  })

  it('produces the documented examples', () => {
    expect(normalizeArabic('أَخْبَارُ الْعَالَم')).toBe('اخبار العالم')
    expect(normalizeArabic('إخبار')).toBe('اخبار')
    expect(normalizeArabic('مدرسة')).toBe('مدرسه')
    expect(normalizeArabic('مدرسه')).toBe('مدرسه')
    expect(normalizeArabic('مصرى')).toBe('مصري')
    expect(normalizeArabic('مـــدرس')).toBe('مدرس')
    expect(normalizeArabic('١٢٣')).toBe('123')
    expect(normalizeArabic('NATO 2026')).toBe('nato 2026')
    expect(normalizeArabic('  صحة   الطفل! ')).toBe('صحه الطفل')
  })

  it('converts Extended Arabic-Indic digits too', () => {
    expect(normalizeArabic('۲۰۲۶')).toBe('2026')
  })

  it('is idempotent', () => {
    const samples = [
      'أَخْبَارُ الْعَالَم',
      'مـــدرس ١٢٣ NATO!',
      '  صحة   الطفل! ',
      'ﷲ',
      'مُدَرِّس',
    ]
    for (const sample of samples) {
      const once = normalizeArabic(sample)
      expect(normalizeArabic(once)).toBe(once)
    }
  })

  it('handles empty, whitespace, punctuation and zero-width chars', () => {
    expect(normalizeArabic('')).toBe('')
    expect(normalizeArabic('   ')).toBe('')
    expect(normalizeArabic('!؟.,،؛')).toBe('')
    expect(normalizeArabic('أخ\u200Fبار')).toBe('اخبار')
    expect(normalizeArabic('أخ\u200Bبار\uFEFF')).toBe('اخبار')
    expect(normalizeArabic(null)).toBe('')
    expect(normalizeArabic(undefined)).toBe('')
  })

  it('does not merge ؤ or ئ', () => {
    // docs/08 section 2 step 8: ؤ/ئ are deliberately kept as-is.
    expect(normalizeArabic('مؤسسة')).toBe('مؤسسه')
    expect(normalizeArabic('مؤسسة')).not.toBe(normalizeArabic('موسسه'))
    expect(normalizeArabic('رئيس')).not.toBe(normalizeArabic('رءيس'))
    expect(normalizeArabic('رئيس')).toContain('ئ')
    expect(normalizeArabic('مؤسسة')).toContain('ؤ')
  })

  it('strips SQL wildcard punctuation', () => {
    expect(normalizeArabic('%_')).toBe('')
    expect(normalizeArabic("50% off_now")).toBe('50 off now')
    expect(normalizeArabic("'--")).toBe('')
  })
})

describe('slugifyArabic', () => {
  it('preserves Arabic letters as written without transliteration', () => {
    expect(slugifyArabic('أخبار الاقتصاد')).toBe('أخبار-الاقتصاد')
    expect(slugifyArabic('مدرسة')).toBe('مدرسة')
    expect(slugifyArabic('مصرى')).toBe('مصرى')
    expect(slugifyArabic('إسلام')).toBe('إسلام')
    // ة / أ / ى must NOT be normalized in slugs
    expect(slugifyArabic('مدرسة')).not.toBe(slugifyArabic('مدرسه'))
    expect(slugifyArabic('أخبار')).not.toBe(slugifyArabic('اخبار'))
  })

  it('removes diacritics, tatweel and zero-width/bidi controls', () => {
    expect(slugifyArabic('مُدَرِّس')).toBe('مدرس')
    expect(slugifyArabic('مـــدرس')).toBe('مدرس')
    expect(slugifyArabic('أخ\u200Fبار')).toBe('أخبار')
  })

  it('converts Arabic-Indic digits to Western and lowercases Latin', () => {
    expect(slugifyArabic('مباراة ١-٠')).toBe('مباراة-1-0')
    expect(slugifyArabic('NATO Summit 2026')).toBe('nato-summit-2026')
  })

  it('replaces punctuation with hyphens and collapses them', () => {
    expect(slugifyArabic('  صحة   الطفل! ')).toBe('صحة-الطفل')
    expect(slugifyArabic('أخبار -- اليوم')).toBe('أخبار-اليوم')
    expect(slugifyArabic('--مرحبا--')).toBe('مرحبا')
  })

  it('falls back to news for empty/emoji-only input', () => {
    expect(slugifyArabic('')).toBe('news')
    expect(slugifyArabic('   ')).toBe('news')
    expect(slugifyArabic('😀😀')).toBe('news')
    expect(slugifyArabic('!!!')).toBe('news')
    expect(slugifyArabic(null)).toBe('news')
  })

  it('caps length at 100 characters without trailing hyphen', () => {
    const long = 'خبر '.repeat(60)
    const slug = slugifyArabic(long)
    expect(slug.length).toBeLessThanOrEqual(100)
    expect(slug.endsWith('-')).toBe(false)
    expect(slug.startsWith('خبر')).toBe(true)
  })

  it('allows mixed Arabic/English', () => {
    expect(slugifyArabic('ChatGPT أخبار 2026')).toBe('chatgpt-أخبار-2026')
  })
})

describe('isValidSlug', () => {
  it('accepts Arabic and Latin slugs', () => {
    expect(isValidSlug('أخبار-الاقتصاد')).toBe(true)
    expect(isValidSlug('news-2026')).toBe(true)
    expect(isValidSlug('صفحة')).toBe(true)
  })

  it('rejects invalid slugs', () => {
    expect(isValidSlug('')).toBe(false)
    expect(isValidSlug('-خبر')).toBe(false)
    expect(isValidSlug('خبر-')).toBe(false)
    expect(isValidSlug('خبر--اليوم')).toBe(false)
    expect(isValidSlug('خبر اليوم')).toBe(false)
    expect(isValidSlug('خبر/اليوم')).toBe(false)
    expect(isValidSlug('a'.repeat(101))).toBe(false)
    expect(isValidSlug(null)).toBe(false)
  })
})

describe('tokenizeQuery', () => {
  it('normalizes, splits, dedupes and keeps first 8 tokens', () => {
    expect(tokenizeQuery('  أخبار   الاقتصاد أخبار ')).toEqual([
      'اخبار',
      'الاقتصاد',
    ])
    const nine = 'a b c d e f g h i j'
    expect(tokenizeQuery(nine)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
  })

  it('caps raw query at 100 chars and tokens at 40 chars', () => {
    const long = 'ا'.repeat(150)
    expect(tokenizeQuery(long)).toEqual(['ا'.repeat(40)])
    const words = Array.from({ length: 30 }, () => 'ب'.repeat(10)).join(' ')
    const tokens = tokenizeQuery(words)
    expect(tokens.length).toBeLessThanOrEqual(8)
    for (const t of tokens) expect(t.length).toBeLessThanOrEqual(40)
  })

  it('returns [] for empty or punctuation-only queries', () => {
    expect(tokenizeQuery('')).toEqual([])
    expect(tokenizeQuery('   ')).toEqual([])
    expect(tokenizeQuery('%_ --')).toEqual([])
    expect(tokenizeQuery(null)).toEqual([])
  })
})

describe('toWesternDigits and parsePageNumber', () => {
  it('converts Arabic-Indic digits', () => {
    expect(toWesternDigits('١٢٣')).toBe('123')
    expect(toWesternDigits('۴۵۶')).toBe('456')
  })

  it('parses valid pages and falls back for invalid ones', () => {
    expect(parsePageNumber('2')).toBe(2)
    expect(parsePageNumber('٣')).toBe(3)
    expect(parsePageNumber('0')).toBe(1)
    expect(parsePageNumber('-2')).toBe(1)
    expect(parsePageNumber('abc')).toBe(1)
    expect(parsePageNumber(undefined)).toBe(1)
    expect(parsePageNumber(['4', '5'])).toBe(4)
  })
})
