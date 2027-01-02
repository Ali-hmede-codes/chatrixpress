import { describe, expect, it } from 'vitest'

import { formatTimeAgo } from '../../src/lib/format'

describe('formatTimeAgo', () => {
  const now = new Date('2027-01-02T12:00:00Z')
  const ago = (minutes: number) =>
    formatTimeAgo(new Date(now.getTime() - minutes * 60_000), now)

  it('counts minutes and hours with the right Arabic word', () => {
    expect(ago(0.5)).toBe('الآن')
    expect(ago(1)).toBe('منذ دقيقة')
    expect(ago(2)).toBe('منذ دقيقتين')
    expect(ago(8)).toBe('منذ 8 دقائق')
    expect(ago(59)).toBe('منذ 59 دقيقة')
    expect(ago(60)).toBe('منذ ساعة')
    expect(ago(150)).toBe('منذ ساعتين')
    expect(ago(600)).toBe('منذ 10 ساعات')
    expect(ago(11 * 60)).toBe('منذ 11 ساعة')
  })

  it('is empty from a day on and for a missing time', () => {
    expect(ago(24 * 60 - 1)).toBe('منذ 23 ساعة')
    expect(ago(24 * 60)).toBe('')
    expect(formatTimeAgo(null, now)).toBe('')
    expect(formatTimeAgo('not a date', now)).toBe('')
  })
})
