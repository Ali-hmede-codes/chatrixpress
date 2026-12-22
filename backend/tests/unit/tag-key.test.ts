import { describe, expect, it } from 'vitest'

import {
  cleanTagTitle,
  codePointLength,
  isReservedTagSlug,
  isTagPageIndexable,
  nextAvailableTagSlug,
  processTagAliases,
  tagKeyFromTitle,
  validateTagTitle,
} from '../../src/features/tags/lib/key'

describe('cleanTagTitle and tag keys', () => {
  it('trims, collapses whitespace and strips hashes', () => {
    expect(cleanTagTitle('  #أخبار   الاقتصاد#  ')).toBe('أخبار الاقتصاد')
    expect(cleanTagTitle('## #صحة')).toBe('صحة')
    expect(cleanTagTitle('###')).toBe('')
    expect(cleanTagTitle(null)).toBe('')
  })

  it('normalizes keys so spelling variants collide', () => {
    expect(tagKeyFromTitle('أخبار')).toBe(tagKeyFromTitle('#اخبار'))
    expect(tagKeyFromTitle('مدرسة')).toBe(tagKeyFromTitle('مدرسه'))
    expect(tagKeyFromTitle('  صحة   الطفل ')).toBe('صحه الطفل')
  })

  it('validates title length and requires letters or digits', () => {
    expect(validateTagTitle('#اقتصاد')).toEqual({ value: 'اقتصاد', key: 'اقتصاد' })
    expect(validateTagTitle('')).toHaveProperty('error')
    expect(validateTagTitle('!!!')).toHaveProperty('error')
    expect(validateTagTitle('ا'.repeat(60)).error).toBeUndefined()
    expect(validateTagTitle('ا'.repeat(61))).toHaveProperty('error')
    expect(codePointLength('مدرسة')).toBe(5)
  })
})

describe('nextAvailableTagSlug and reserved slugs', () => {
  it('returns base when free, then numeric suffixes', () => {
    expect(nextAvailableTagSlug('اقتصاد', [])).toBe('اقتصاد')
    expect(nextAvailableTagSlug('اقتصاد', ['اقتصاد'])).toBe('اقتصاد-2')
    expect(nextAvailableTagSlug('اقتصاد', ['اقتصاد', 'اقتصاد-2'])).toBe('اقتصاد-3')
  })

  it('truncates base safely without trailing hyphens', () => {
    const base = `${'ا'.repeat(98)}-ب`
    const slug = nextAvailableTagSlug(base, [base])
    expect(slug.length).toBeLessThanOrEqual(100)
    expect(slug.endsWith('-2')).toBe(true)
    expect(slug).not.toContain('--')
  })

  it('reserves the page slug', () => {
    expect(isReservedTagSlug('page')).toBe(true)
    expect(isReservedTagSlug('PAGE')).toBe(true)
    expect(isReservedTagSlug('اقتصاد')).toBe(false)
  })
})

describe('processTagAliases', () => {
  it('cleans, strips hashes, dedupes normalized forms and caps at 10', () => {
    const res = processTagAliases(
      ['#أخبار', 'اخبار', ' أخبار ', 'اقتصاد', 'ثالث', '', '#رابع#'],
      'أخبار',
    )
    expect(res.error).toBeUndefined()
    // 'أخبار' equals tag key → dropped; 'اخبار' normalizes to same; ' ثالث' kept
    expect(res.aliases).toEqual(['اقتصاد', 'ثالث', 'رابع'])
  })

  it('drops alias equal to the tag key after normalization', () => {
    const res = processTagAliases(['اقتصاد', 'اقتصادی'], 'اقتصاد')
    expect(res.aliases).toEqual(['اقتصادی'])
  })

  it('enforces alias length and max 10 aliases', () => {
    expect(processTagAliases(['ا'.repeat(40)]).error).toBeUndefined()
    expect(processTagAliases(['ا'.repeat(41)]).error).toBeDefined()
    const eleven = Array.from({ length: 11 }, (_, i) => `كلمة${i}`)
    expect(processTagAliases(eleven).error).toBeDefined()
    const ten = Array.from({ length: 10 }, (_, i) => `كلمة${i}`)
    expect(processTagAliases(ten).aliases).toHaveLength(10)
    expect(processTagAliases(null).aliases).toEqual([])
  })
})

describe('isTagPageIndexable', () => {
  it('requires a description and at least 3 published articles', () => {
    expect(isTagPageIndexable({ description: 'وصف' }, 3)).toBe(true)
    expect(isTagPageIndexable({ description: 'وصف' }, 2)).toBe(false)
    expect(isTagPageIndexable({ description: '  ' }, 3)).toBe(false)
    expect(isTagPageIndexable({ description: null }, 3)).toBe(false)
    expect(isTagPageIndexable(null, 5)).toBe(false)
  })
})
