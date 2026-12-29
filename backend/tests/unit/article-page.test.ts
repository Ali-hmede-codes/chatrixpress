import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  formatArticleTime,
  formatArticleUpdate,
  formatClockTime,
  formatListTime,
  resolveTimeZone,
  siteTimeZone,
} from '../../src/lib/format'
import {
  parseReaderSize,
  READER_SIZE_SCRIPT,
  READER_SIZES,
  stepReaderSize,
} from '../../src/lib/reader-size'

const now = new Date('2026-12-25T18:00:00.000Z')
const options = { timeZone: 'UTC', now }

describe('article times', () => {
  it('shows the hour with today, yesterday or the full date', () => {
    expect(formatArticleTime('2026-12-25T14:30:00.000Z', options)).toBe('اليوم 14:30')
    expect(formatArticleTime('2026-12-24T23:59:00.000Z', options)).toBe('أمس 23:59')
    expect(formatArticleTime('2026-12-18T09:05:00.000Z', options)).toBe('18 ديسمبر 2026، 09:05')
    expect(formatArticleTime('', options)).toBe('')
  })

  it('uses the site time zone to decide the day', () => {
    const beirut = { timeZone: 'Asia/Beirut', now }
    expect(formatArticleTime('2026-12-24T22:30:00.000Z', beirut)).toBe('اليوم 00:30')
    expect(formatArticleTime('2026-12-24T22:30:00.000Z', options)).toBe('أمس 22:30')
  })

  it('shows the update only when it tells the reader something new', () => {
    const published = '2026-12-25T10:00:00.000Z'
    expect(formatArticleUpdate(published, '2026-12-25T10:09:00.000Z', options)).toBe('')
    expect(formatArticleUpdate(published, '2026-12-25T15:10:00.000Z', options)).toBe('15:10')
    expect(formatArticleUpdate('2026-12-20T10:00:00.000Z', '2026-12-25T15:10:00.000Z', options)).toBe(
      'اليوم 15:10',
    )
    expect(formatArticleUpdate(null, published, options)).toBe('')
  })

  it('adds the year to list dates from past years only', () => {
    expect(formatListTime('2026-12-25T14:30:00.000Z', options)).toBe('اليوم 14:30')
    expect(formatListTime('2026-12-18T14:30:00.000Z', options)).toBe('18 ديسمبر')
    expect(formatListTime('2024-12-18T14:30:00.000Z', options)).toBe('18 ديسمبر 2024')
  })
})

describe('site time zone', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is Lebanon unless another one was chosen', () => {
    for (const value of [undefined, '', ' ', 'UTC']) expect(siteTimeZone(value)).toBe('Asia/Beirut')
    expect(siteTimeZone('Asia/Baghdad')).toBe('Asia/Baghdad')
    expect(siteTimeZone('Etc/UTC')).toBe('Etc/UTC')
  })

  it('shows Lebanon time on a server still set to UTC, in winter and summer', () => {
    vi.stubEnv('SITE_TIMEZONE', 'UTC')
    expect(formatClockTime('2026-12-29T13:00:00.000Z')).toBe('15:00')
    expect(formatClockTime('2026-07-01T13:00:00.000Z')).toBe('16:00')
  })

  it('uses Lebanon time when the name is wrong', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveTimeZone('Not/AZone')).toBe('Asia/Beirut')
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})

describe('reader text size', () => {
  it('steps between fixed sizes and stops at both ends', () => {
    expect(stepReaderSize(100, 1)).toBe(115)
    expect(stepReaderSize(100, -1)).toBe(90)
    expect(stepReaderSize(150, 1)).toBe(150)
    expect(stepReaderSize(90, -1)).toBe(90)
  })

  it('ignores saved values that are not a known size', () => {
    for (const value of [null, '', 'abc', '101', '"><script>']) {
      expect(parseReaderSize(value)).toBe(100)
    }
    expect(parseReaderSize('130')).toBe(130)
  })

  it('applies a saved size before the first paint', () => {
    const run = (saved: string | null) => {
      const set: string[] = []
      new Function('localStorage', 'document', READER_SIZE_SCRIPT)(
        { getItem: () => saved },
        { documentElement: { setAttribute: (name: string, value: string) => set.push(`${name}=${value}`) } },
      )
      return set
    }
    for (const size of READER_SIZES.filter((value) => value !== 100)) {
      expect(run(String(size))).toEqual([`data-reader-size=${size}`])
    }
    expect(run('999')).toEqual([])
    expect(run(null)).toEqual([])
  })
})
