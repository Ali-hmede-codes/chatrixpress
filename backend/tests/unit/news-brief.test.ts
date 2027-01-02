import { describe, expect, it } from 'vitest'

import {
  briefCountLabel,
  readBriefItems,
  readBriefSettings,
  resolveBriefPosition,
  selectBriefItems,
} from '../../src/features/news-brief/lib/brief'
import { createWordMatcher, isUsableWord } from '../../src/features/news-brief/lib/match'
import {
  BRIEF_INTERVALS,
  briefPeriodKey,
  isBriefDue,
  nextBriefAt,
  normalizeBriefInterval,
} from '../../src/features/news-brief/lib/schedule'
import { newsBriefEvent } from '../../src/features/webhooks/lib/events'

const matches = (word: string, headline: string) => createWordMatcher([word])(headline)

describe('news brief words', () => {
  it('takes every headline when there are no words', () => {
    for (const words of [[], null, undefined, ['  ', '!!']]) {
      expect(createWordMatcher(words)('أي خبر')).toBe(true)
    }
  })

  it.each([
    ['إيران', 'ايران تعلن'],
    ['ايران', 'تصريح من إيران'],
    ['غزة', 'قصف على غزه'],
    ['آذار', 'في أذار المقبل'],
    ['انفجار', 'اِنْفِجار كبير'],
    ['لبنان', 'لبـــنان اليوم'],
    ['لبنان', '«لبنان»: بيان'],
    ['7', 'مقتل ٧ أشخاص'],
    ['nato', 'اجتماع NATO'],
  ])('ignores spelling differences: %s', (word, headline) => {
    expect(matches(word, headline)).toBe(true)
  })

  it.each([
    ['لبنان', 'سوريا ولبنان'],
    ['لبنان', 'اجتماع بلبنان'],
    ['لبنان', 'الحكومة اللبنانية'],
    ['جيش', 'بيان للجيش'],
    ['الجيش', 'بيان للجيش'],
    ['الجيش', 'والجيش يرد'],
    ['ألمانيا', 'زيارة لألمانيا'],
    ['انفجار', 'سلسلة انفجارات'],
    ['غارة', 'غارات على الجنوب'],
    ['مجلس وزراء', 'جلسة لمجلس الوزراء اليوم'],
  ])('matches joined letters and common endings: %s', (word, headline) => {
    expect(matches(word, headline)).toBe(true)
  })

  it.each([
    ['قطر', 'قطرة ماء'],
    ['حرب', 'الحرباء'],
    ['بحر', 'وزير البحرين'],
    ['مطار', 'مطاردة في الطريق'],
    ['دم', 'تقدم القوات'],
    ['حر', 'سفينة في البحر'],
    ['مجلس النواب', 'النواب في مجلس آخر'],
    ['لبنان', 'أخبار سوريا'],
  ])('does not match a different word: %s', (word, headline) => {
    expect(matches(word, headline)).toBe(false)
  })

  it('needs only one of several words', () => {
    const matcher = createWordMatcher(['غزة', 'زلزال'])
    expect(matcher('زلزال يضرب تركيا')).toBe(true)
    expect(matcher('افتتاح معرض')).toBe(false)
  })

  it('rejects entries without letters or digits', () => {
    expect(isUsableWord('غزة')).toBe(true)
    for (const value of ['', ' - ', '؟!', null, 5]) expect(isUsableWord(value)).toBe(false)
  })
})

describe('news brief schedule', () => {
  const zone = 'Asia/Beirut' // UTC+2 in winter
  const at = (time: string) => new Date(`2026-12-31T${time}:00+02:00`)

  it('uses 4 hours when the stored interval is missing or not offered', () => {
    expect([undefined, null, '', '5', '24', 'x'].map(normalizeBriefInterval)).toEqual([4, 4, 4, 4, 4, 4])
    expect(normalizeBriefInterval('6')).toBe(6)
  })

  it('is due once in each period of the day', () => {
    expect(isBriefDue(null, null, at('13:10'), 4, zone)).toBe(true)
    expect(isBriefDue(at('12:00'), null, at('15:59'), 4, zone)).toBe(false)
    expect(isBriefDue(at('12:00'), null, at('16:00'), 4, zone)).toBe(true)
    // A manual brief at 15:50 does not move the 16:00 one.
    expect(isBriefDue(at('15:50'), null, at('16:00'), 4, zone)).toBe(true)
    // The same period of the next day is another period.
    expect(isBriefDue(at('12:00'), null, new Date('2027-01-01T12:00:00+02:00'), 4, zone)).toBe(true)
  })

  it('waits for the next fixed time after the settings are saved', () => {
    // 4 hours changed to 1 hour at 14:30: nothing until 15:00.
    expect(isBriefDue(at('12:00'), at('14:30'), at('14:35'), 1, zone)).toBe(false)
    expect(isBriefDue(at('12:00'), at('14:30'), at('15:00'), 1, zone)).toBe(true)
    // Turned on for the first time, or again after a day off.
    expect(isBriefDue(null, at('13:10'), at('13:15'), 4, zone)).toBe(false)
    expect(isBriefDue(new Date('2026-12-30T12:00:00+02:00'), at('13:10'), at('13:15'), 4, zone)).toBe(false)
    expect(isBriefDue(null, at('13:10'), at('16:00'), 4, zone)).toBe(true)
    // An older save changes nothing, and a save does not allow a second brief.
    expect(isBriefDue(at('12:00'), at('09:00'), at('15:59'), 4, zone)).toBe(false)
    expect(isBriefDue(at('12:00'), at('09:00'), at('16:00'), 4, zone)).toBe(true)
  })

  it('catches up after the server was down', () => {
    expect(isBriefDue(at('04:00'), null, at('13:27'), 4, zone)).toBe(true)
  })

  it('finds the next fixed time in the site time zone', () => {
    expect(nextBriefAt(at('13:10'), 4, zone)).toEqual(at('16:00'))
    expect(nextBriefAt(at('16:00'), 4, zone)).toEqual(at('20:00'))
    expect(nextBriefAt(at('23:59'), 12, zone)).toEqual(new Date('2027-01-01T00:00:00+02:00'))
    expect(nextBriefAt(new Date('2026-12-31T10:00:00Z'), 1, 'Asia/Kolkata').toISOString()).toBe(
      '2026-12-31T10:30:00.000Z',
    )
  })

  it('never waits long enough for a headline to expire, also on clock-change days', () => {
    for (const day of ['2026-03-29', '2026-10-25', '2026-12-31']) {
      for (const hours of BRIEF_INTERVALS) {
        const start = new Date(`${day}T00:00:00+02:00`)
        const next = nextBriefAt(start, hours, zone)
        expect(briefPeriodKey(next, hours, zone)).not.toBe(briefPeriodKey(start, hours, zone))
        expect(next.getTime() - start.getTime()).toBeLessThanOrEqual(13 * 60 * 60 * 1000)
      }
    }
  })
})

describe('news brief items', () => {
  const now = new Date('2026-12-31T12:00:00Z')
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString()
  const row = (id: string, hours: number, extra: Record<string, unknown> = {}) => ({
    id,
    headline: `خبر ${id}`,
    addedAt: hoursAgo(hours),
    breaking: true,
    ...extra,
  })
  const select = (rows: unknown, options: Partial<Parameters<typeof selectBriefItems>[0]> = {}) =>
    selectBriefItems({ rows, words: [], usedIds: [], maxItems: 10, now, ...options })
  const ids = (items: Array<{ id: string }>) => items.map((item) => item.id)

  it('never takes a normal headline, even when a word matches', () => {
    const rows = [
      row('a', 1, { headline: 'لبنان: عاجل' }),
      row('b', 1, { headline: 'لبنان: عادي', breaking: false }),
    ]
    expect(ids(select(rows))).toEqual(['a'])
    expect(ids(select(rows, { words: ['لبنان'] }))).toEqual(['a'])
  })

  it('takes matching items only, newest first', () => {
    const rows = [
      row('old', 5, { headline: 'زلزال أول' }),
      row('other', 2, { headline: 'مباراة' }),
      row('new', 1, { headline: 'زلزال ثان' }),
    ]
    expect(ids(select(rows, { words: ['زلزال'] }))).toEqual(['new', 'old'])
  })

  it('skips items of earlier briefs and leaves the rest for the next one', () => {
    const rows = [row('a', 1), row('b', 2), row('c', 3)]
    const first = ids(select(rows, { maxItems: 2 }))
    expect(first).toEqual(['a', 'b'])
    expect(ids(select(rows, { maxItems: 2, usedIds: first }))).toEqual(['c'])
    expect(select(rows, { usedIds: ['a', 'b', 'c'] })).toEqual([])
  })

  it('takes a headline that became «عاجل» after an earlier brief', () => {
    const changed = row('late', 9)
    expect(ids(select([changed, row('used', 1)], { usedIds: ['used'] }))).toEqual(['late'])
  })

  it('ignores expired, empty and broken rows', () => {
    expect(select([row('x', 24), row('y', 1, { headline: ' ' }), { headline: 'بلا معرّف' }, null, 3])).toEqual([])
    expect(select(undefined)).toEqual([])
  })

  it('copies the item, and keeps only safe links', () => {
    const source = row('a', 1, { url: '/article/5' })
    const [item] = select([source])
    source.headline = 'تغيّر'
    expect(item).toEqual({ id: 'a', headline: 'خبر a', url: '/article/5', addedAt: hoursAgo(1) })
    expect(select([row('b', 1, { url: 'javascript:alert(1)' })])[0].url).toBeNull()
    expect(readBriefItems([item, null, { id: 1 }, 'x'])).toEqual([item])
  })
})

describe('news brief settings', () => {
  it('stays off and unsent until an admin turns it on', () => {
    expect(readBriefSettings(null)).toEqual({
      enabled: false,
      words: [],
      intervalHours: 4,
      maxItems: 10,
      position: 'afterTop',
      afterCategory: null,
      sendWebhook: false,
    })
  })

  it('reads and limits stored values', () => {
    const settings = readBriefSettings({
      enabled: true,
      words: ['غزة', 4],
      interval: '8',
      maxItems: 99,
      position: 'nowhere',
      afterCategory: { id: 7 },
      sendWebhook: true,
    })
    expect(settings).toMatchObject({ enabled: true, words: ['غزة'], intervalHours: 8, maxItems: 20 })
    expect(settings).toMatchObject({ position: 'afterTop', afterCategory: '7', sendWebhook: true })
  })

  it('moves before the sections when the chosen section is not on the page', () => {
    const chosen = { position: 'afterSection', afterCategory: '3' } as const
    expect(resolveBriefPosition(chosen, [1, 3])).toBe('afterSection')
    expect(resolveBriefPosition(chosen, [1, 2])).toBe('afterTrending')
    expect(resolveBriefPosition({ position: 'bottom', afterCategory: '3' }, [])).toBe('bottom')
  })

  it('counts in Arabic', () => {
    expect([1, 2, 3, 10, 11].map(briefCountLabel)).toEqual([
      'خبر واحد', 'خبران', '3 أخبار', '10 أخبار', '11 خبرًا',
    ])
  })
})

describe('news brief webhook message', () => {
  it('is one ready text with every item', () => {
    const event = newsBriefEvent({
      id: 12,
      createdAt: '2026-12-31T12:00:00.000Z',
      items: [
        { id: 'a', headline: 'الأول', url: '/article/5', addedAt: '2026-12-31T11:00:00.000Z' },
        { id: 'b', headline: 'الثاني', url: null, addedAt: null },
      ],
    })
    expect(event.type).toBe('news_brief.created')
    expect(event.text).toMatch(/^موجز الأخبار\n\n• الأول\nhttps?:\/\/[^\n]+\/article\/5\n\n• الثاني$/)
    expect(event.data).toMatchObject({ id: '12', title: 'موجز الأخبار' })
    expect(event.data.items).toHaveLength(2)
  })
})
