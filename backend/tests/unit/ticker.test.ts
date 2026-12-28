import { describe, expect, it } from 'vitest'

import {
  readTickerSettings,
  selectTickerEntries,
  type TickerOrder,
} from '../../src/features/quick-news/ticker'

const at = (hour: number) => `2026-12-25T${String(hour).padStart(2, '0')}:00:00.000Z`

const headlines = [
  { id: 'breaking-a', title: 'عاجل أول', href: null, breaking: true, media: null, addedAt: at(9) },
  { id: 'breaking-b', title: 'عاجل ثان', href: '/trending', breaking: true, media: null, addedAt: at(6) },
]
const articles = [
  { id: 1, title: 'الأحدث', publishedAt: at(10) },
  { id: 2, title: 'مقال عاجل', publishedAt: at(8) },
  { id: 3, title: 'أقدم', publishedAt: at(7) },
]

function ids(order: TickerOrder, limit = 12) {
  return selectTickerEntries({ headlines, articles, breakingIds: [2], order, limit }).map(
    (entry) => (entry.kind === 'headline' ? entry.item.id : entry.article.id),
  )
}

describe('على مدار الساعة row selection', () => {
  it('puts all breaking news first, newest first inside each group', () => {
    expect(ids('breakingFirst')).toEqual(['breaking-a', 2, 'breaking-b', 1, 3])
  })

  it('can order everything by time', () => {
    expect(ids('newestFirst')).toEqual([1, 'breaking-a', 2, 3, 'breaking-b'])
  })

  it('cuts after ordering, so breaking news is never lost behind articles', () => {
    expect(ids('breakingFirst', 3)).toEqual(['breaking-a', 2, 'breaking-b'])
  })

  it('lists a normal headline by time, after the breaking news', () => {
    const entries = selectTickerEntries({
      headlines: [{ ...headlines[0]!, breaking: false }, headlines[1]!],
      articles: [],
      breakingIds: [],
      order: 'breakingFirst',
      limit: 12,
    })
    expect(entries.map((entry) => entry.breaking)).toEqual([true, false])
  })

  it('skips repeated and untitled articles and keeps headlines without a time on top', () => {
    const entries = selectTickerEntries({
      headlines: [
        { id: 'breaking-old', title: 'بلا وقت', href: null, breaking: true, media: null, addedAt: null },
      ],
      articles: [articles[0]!, articles[0]!, { id: 9, title: '', publishedAt: at(11) }],
      breakingIds: [],
      order: 'newestFirst',
      limit: 12,
    })
    expect(entries.map((entry) => entry.kind)).toEqual(['headline', 'article'])
  })
})

describe('على مدار الساعة settings', () => {
  it('uses the defaults when nothing is saved', () => {
    expect(readTickerSettings(null)).toEqual({
      enabled: true,
      title: 'على مدار الساعة',
      style: 'timeline',
      order: 'breakingFirst',
      limit: 8,
      highlightBreaking: true,
      showTime: true,
    })
  })

  it('reads saved values and corrects unusable ones', () => {
    expect(
      readTickerSettings({
        tickerEnabled: false,
        tickerTitle: '  لحظة بلحظة ',
        tickerStyle: 'box',
        tickerOrder: 'unknown',
        tickerLimit: 99,
        tickerHighlightBreaking: false,
        tickerShowTime: false,
      }),
    ).toEqual({
      enabled: false,
      title: 'لحظة بلحظة',
      style: 'box',
      order: 'breakingFirst',
      limit: 12,
      highlightBreaking: false,
      showTime: false,
    })
  })
})
