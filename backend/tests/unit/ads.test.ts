import { describe, expect, it } from 'vitest'

import { completeAdUrl } from '../../src/features/ads/collections/Campaigns'
import {
  buildAdsTxt,
  firstBadAdsTxtLine,
  parseAdsenseClient,
  parseAdsenseSlot,
  parseOptadScript,
  parseUnitCode,
} from '../../src/features/ads/lib/networks'
import {
  AD_PAGE_MAPS,
  AD_POSITION_KEYS,
  AD_POSITIONS,
  bodyAdIndexes,
} from '../../src/features/ads/lib/positions'
import {
  buildAdSlots,
  campaignStatus,
  initialShow,
  MAX_ADS_PER_SLOT,
  networkScripts,
  takenPositions,
  UPCOMING_AD_MS,
} from '../../src/features/ads/lib/slots'

const NOW = Date.parse('2026-12-29T12:00:00.000Z')
const MINUTE = 60_000
const at = (offset: number) => new Date(NOW + offset).toISOString()

const image = (id = 1) => ({ id, url: `/api/campaign-images/file/${id}.png`, width: 970, height: 250 })

const campaign = (data: Record<string, unknown> = {}) => ({
  id: 1,
  name: 'متجر',
  url: 'https://example.com/offer',
  image: image(),
  enabled: true,
  startAt: at(-60 * MINUTE),
  endAt: at(60 * MINUTE),
  positions: ['home_top'],
  ...data,
})

const adsense = {
  adsEnabled: true,
  network: 'adsense',
  adsenseClient: 'ca-pub-1234567890123456',
  adsenseSlot: '1111111111',
  networkPositions: ['home_top', 'article_rail'],
}

const optad = {
  adsEnabled: true,
  network: 'optad360',
  optadScript: 'https://get.optad360.io/sf/abc-1/plugin.min.js',
  networkPositions: ['home_top', 'article_rail'],
}

describe('ad dates', () => {
  it('runs from the start moment up to, but not including, the end moment', () => {
    const ad = campaign()
    expect(campaignStatus(ad, Date.parse(ad.startAt) - 1)).toBe('scheduled')
    expect(campaignStatus(ad, Date.parse(ad.startAt))).toBe('live')
    expect(campaignStatus(ad, Date.parse(ad.endAt) - 1)).toBe('live')
    expect(campaignStatus(ad, Date.parse(ad.endAt))).toBe('ended')
    expect(campaignStatus({ ...ad, enabled: false }, NOW)).toBe('paused')
    expect(campaignStatus({ enabled: true, startAt: null, endAt: null }, NOW)).toBe('ended')
  })

  it('puts an ad in the page early enough for cached HTML, but not before', () => {
    const soon = campaign({ startAt: at(UPCOMING_AD_MS) })
    const later = campaign({ startAt: at(UPCOMING_AD_MS + 1) })
    expect(buildAdSlots(null, [soon], NOW).home_top?.ads).toHaveLength(1)
    expect(buildAdSlots(null, [later], NOW)).toEqual({})
    expect(initialShow(buildAdSlots(null, [soon], NOW).home_top!, NOW)).toBe('none')
    // Longest age of cached data: 30 s + 5 min in the origin, 5 + 1 min at the edge.
    expect(UPCOMING_AD_MS).toBeGreaterThan(11.5 * MINUTE)
  })
})

describe('what a position shows', () => {
  it('own ad first, then the network, then nothing', () => {
    const both = buildAdSlots(adsense, [campaign()], NOW)
    expect(both.home_top?.ads).toHaveLength(1)
    expect(both.home_top?.unit).not.toBeNull()
    expect(initialShow(both.home_top!, NOW)).toBe('0')
    // Same cached page after the ad ended.
    expect(initialShow(both.home_top!, NOW + 61 * MINUTE)).toBe('net')

    expect(initialShow(buildAdSlots(adsense, [], NOW).home_top!, NOW)).toBe('net')
    expect(buildAdSlots(adsense, [], NOW).home_bottom).toBeUndefined()
    expect(buildAdSlots(null, [], NOW)).toEqual({})
  })

  it('shows an ad in each of its positions and nowhere else', () => {
    const slots = buildAdSlots(null, [campaign({ positions: ['home_bottom', 'article_rail', 'gone'] })], NOW)
    expect(Object.keys(slots).sort()).toEqual(['article_rail', 'home_bottom'])
  })

  it('leaves out paused, ended, unsafe and image-less ads', () => {
    for (const data of [
      { enabled: false },
      { endAt: at(0) },
      { url: 'javascript:alert(1)' },
      { url: 'http://example.com' },
      { url: '//evil.example' },
      { image: null },
      { image: 7 },
      { image: { ...image(), width: null } },
      { positions: null },
    ]) {
      expect(buildAdSlots(null, [campaign(data)], NOW), JSON.stringify(data)).toEqual({})
    }
  })

  it('keeps running ads when a position is overbooked', () => {
    const upcoming = Array.from({ length: 8 }, (_, id) => campaign({ id, startAt: at(MINUTE), endAt: at(5 * MINUTE) }))
    const running = Array.from({ length: 8 }, (_, id) => campaign({ id: 100 + id }))
    const ads = buildAdSlots(null, [...upcoming, ...running], NOW).home_top!.ads
    expect(ads).toHaveLength(MAX_ADS_PER_SLOT)
    expect(ads.slice(0, 8).every((ad) => Number(ad.id) >= 100)).toBe(true)
  })

  it('the main switch hides everything', () => {
    expect(buildAdSlots({ ...adsense, adsEnabled: false }, [campaign()], NOW)).toEqual({})
    expect(networkScripts({ ...adsense, adsEnabled: false })).toBeNull()
  })
})

describe('network choice', () => {
  it('loads only the chosen network, and only when it is set up', () => {
    const everything = { ...optad, ...adsense, optadScript: optad.optadScript }
    expect(networkScripts(everything)?.scripts).toEqual([
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456',
    ])
    expect(networkScripts({ ...everything, network: 'optad360' })?.scripts).toEqual([
      'https://get.optad360.io/sf/abc-1/plugin.min.js',
    ])
    expect(networkScripts({ ...everything, network: 'none' })).toBeNull()
    expect(networkScripts({ ...everything, network: 'other' })).toBeNull()
    expect(networkScripts({ ...adsense, adsenseClient: '' })).toBeNull()
    expect(networkScripts({ ...optad, optadScript: 'https://evil.example/a.js' })).toBeNull()
    expect(networkScripts(null)).toBeNull()
  })

  it('loads the optAd360 consent script first', () => {
    const cmp = '//cmp.optad360.io/items/x.min.js'
    expect(networkScripts({ ...optad, optadCmpScript: cmp })?.scripts).toEqual([
      'https://cmp.optad360.io/items/x.min.js',
      'https://get.optad360.io/sf/abc-1/plugin.min.js',
    ])
  })

  it('uses the shared AdSense unit unless the position has its own', () => {
    const slots = buildAdSlots(
      { ...adsense, adsenseUnits: [{ position: 'article_rail', slot: '2222222222' }] },
      [],
      NOW,
    )
    expect(slots.home_top?.unit).toMatchObject({ network: 'adsense', slot: '1111111111' })
    expect(slots.article_rail?.unit).toMatchObject({ network: 'adsense', slot: '2222222222' })
    expect(buildAdSlots({ ...adsense, adsenseSlot: null }, [], NOW)).toEqual({})
  })

  it('gives optAd360 a pasted unit or an empty named box', () => {
    const slots = buildAdSlots(
      { ...optad, optadUnits: [{ position: 'home_top', code: '<ins class="x" data-slot="3"></ins>' }] },
      [],
      NOW,
    )
    expect(slots.home_top?.unit).toEqual({ network: 'optad360', html: '<ins class="x" data-slot="3"></ins>' })
    expect(slots.article_rail?.unit).toEqual({ network: 'optad360', html: null })
  })
})

describe('pasted network codes', () => {
  const unit = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456" crossorigin="anonymous"></script>
<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-1234567890123456" data-ad-slot="9876543210"></ins>`

  it('finds the AdSense numbers in an ID or in the whole code', () => {
    for (const value of ['ca-pub-1234567890123456', ' pub-1234567890123456 ', unit]) {
      expect(parseAdsenseClient(value)).toBe('ca-pub-1234567890123456')
    }
    for (const value of ['', '1234567890123456', 'ca-pub-12', null, 5]) {
      expect(parseAdsenseClient(value)).toBeNull()
    }
    expect(parseAdsenseSlot(unit)).toBe('9876543210')
    expect(parseAdsenseSlot(' 9876543210 ')).toBe('9876543210')
    expect(parseAdsenseSlot('ca-pub-1234567890123456')).toBeNull()
  })

  it('accepts only scripts of optad360', () => {
    const url = 'https://get.optad360.io/sf/11-22/plugin.min.js'
    for (const value of [url, '//get.optad360.io/sf/11-22/plugin.min.js', `<script async src="//get.optad360.io/sf/11-22/plugin.min.js"></script>`]) {
      expect(parseOptadScript(value)).toBe(url)
    }
    for (const value of [
      '',
      'https://get.optad360.io.evil.example/a.js',
      'https://notoptad360.io/a.js',
      'https://user:pass@get.optad360.io/a.js',
      'https://get.optad360.io/page.html',
      'javascript:alert(1)',
      '<script>alert(1)</script>',
    ]) {
      expect(parseOptadScript(value), value).toBeNull()
    }
  })

  it('rebuilds unit codes from safe attributes only', () => {
    expect(
      parseUnitCode(`<!-- top --><ins class='a b' style="color:red" data-x="1 & 2"></ins>\n<div id="z"></div>`),
    ).toBe('<ins class="a b" data-x="1 &amp; 2"></ins><div id="z"></div>')
    for (const value of [
      '',
      'text',
      '<ins class="a"></ins><script>alert(1)</script>',
      '<ins onclick="alert(1)"></ins>',
      '<div><img src=x onerror=alert(1)></div>',
      '<iframe src="https://example.com"></iframe>',
      '<ins class="a" <script>></ins>',
    ]) {
      expect(parseUnitCode(value), value).toBeNull()
    }
  })
})

describe('ads.txt', () => {
  const google = 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0'

  it('adds the Google line once and keeps the pasted lines', () => {
    const adsTxt = '# optAd360\ngoogle.com,pub-1234567890123456,direct,f08c47fec0942fa0\n\nexample.com, 12, RESELLER\nexample.com, 12, RESELLER'
    expect(buildAdsTxt({ adsenseClient: 'ca-pub-1234567890123456', adsTxt })).toBe(
      `${google}\n# optAd360\nexample.com, 12, RESELLER\n`,
    )
    expect(buildAdsTxt({})).toBe('')
  })

  it('names the first wrong line', () => {
    expect(firstBadAdsTxtLine(`${google}\n# note\nOWNERDOMAIN=example.com\nexample.com, 1, RESELLER # x`)).toBeNull()
    expect(firstBadAdsTxtLine(`${google}\n<html>`)).toBe(2)
    expect(firstBadAdsTxtLine('example.com, 1, OTHER')).toBe(1)
    expect(firstBadAdsTxtLine('')).toBeNull()
  })
})

describe('places taken by another ad', () => {
  const holder = campaign({ id: 7, name: 'صاحب المكان', positions: ['home_top', 'article_rail'] })

  it('holds every place of a running, scheduled or paused ad', () => {
    const later = { startAt: at(60 * MINUTE), endAt: at(120 * MINUTE) }
    for (const data of [{}, later, { enabled: false }]) {
      const taken = takenPositions([{ ...holder, ...data }], NOW)
      expect(Object.keys(taken)).toEqual(['home_top', 'article_rail'])
      expect(taken.home_top?.name).toBe('صاحب المكان')
    }
  })

  it('frees them when the ad ends, and never blocks the ad itself', () => {
    expect(takenPositions([holder], Date.parse(holder.endAt))).toEqual({})
    expect(takenPositions([holder], NOW, 7)).toEqual({})
    expect(takenPositions([holder], NOW, '7')).toEqual({})
  })
})

describe('ad positions', () => {
  it('draws every position once, on the map of its own page', () => {
    for (const [page, map] of Object.entries(AD_PAGE_MAPS)) {
      const drawn = [...map.main, ...(map.side ?? [])].flatMap((row) => ('slot' in row ? [row.slot] : []))
      expect(drawn.sort()).toEqual(
        AD_POSITION_KEYS.filter((key) => AD_POSITIONS[key].page === page).sort(),
      )
    }
  })

  it('places ads between paragraphs, never after the last one', () => {
    const p = { type: 'paragraph', children: [{ text: 'x' }] }
    const empty = { type: 'paragraph', children: [] }
    const story = (count: number) => Array.from({ length: count }, () => p)
    expect(bodyAdIndexes(undefined)).toEqual({ first: null, second: null })
    expect(bodyAdIndexes(story(1))).toEqual({ first: null, second: null })
    expect(bodyAdIndexes(story(2))).toEqual({ first: 0, second: null })
    expect(bodyAdIndexes(story(6))).toEqual({ first: 2, second: null })
    expect(bodyAdIndexes(story(7))).toEqual({ first: 2, second: 5 })
    expect(bodyAdIndexes(story(20))).toEqual({ first: 2, second: 7 })
    expect(bodyAdIndexes([{ type: 'heading' }, p, empty, p])).toEqual({ first: 1, second: null })
  })
})

describe('ad link', () => {
  it('completes what people type without hiding mistakes', () => {
    expect(completeAdUrl(' example.com/a ')).toBe('https://example.com/a')
    expect(completeAdUrl('/category/x')).toBe('/category/x')
    expect(completeAdUrl('https://example.com')).toBe('https://example.com')
    expect(completeAdUrl('javascript:alert(1)')).toBe('javascript:alert(1)')
  })
})
