/**
 * What each position shows. Rule: a live ad of the site's own, else the chosen
 * network, else nothing. Pure module, covered by tests/unit/ads.test.ts.
 */

import { isSafeNavUrl } from '../../../lib/validation'
import {
  normalizeAdNetwork,
  parseAdsenseClient,
  parseAdsenseSlot,
  parseOptadScript,
  parseUnitCode,
} from './networks'
import { AD_POSITION_KEYS, isAdPositionKey, type AdPositionKey } from './positions'

/**
 * Ads starting this soon are already in the page. A visitor can get HTML that
 * is about 12 minutes old (6 at the edge, 6 in the origin's read cache), and
 * the browser starts the ad on time (slot-element.ts).
 */
export const UPCOMING_AD_MS = 20 * 60_000

/** globals.css has one rule per index. */
export const MAX_ADS_PER_SLOT = 10

type Doc = Record<string, any>

export type CampaignStatus = 'live' | 'scheduled' | 'ended' | 'paused'

const time = (value: unknown) =>
  value instanceof Date ? value.getTime() : typeof value === 'string' ? Date.parse(value) : NaN

/** The end moment itself is already over. */
export function campaignStatus(
  ad: { enabled?: unknown; startAt?: unknown; endAt?: unknown },
  now: number,
): CampaignStatus {
  if (ad.enabled === false) return 'paused'
  const start = time(ad.startAt)
  const end = time(ad.endAt)
  if (!(now < end)) return 'ended'
  return now >= start ? 'live' : 'scheduled'
}

export type TakenPositions = Partial<Record<AdPositionKey, { name: string; endAt: string }>>

/**
 * Places another ad holds. Each place belongs to one ad until that ad ends or
 * is deleted; a paused or scheduled ad keeps its places too.
 */
export function takenPositions(ads: Doc[], now: number, ownId?: number | string): TakenPositions {
  const taken: TakenPositions = {}
  for (const ad of ads) {
    if (String(ad.id) === String(ownId) || !(now < time(ad.endAt))) continue
    for (const key of Array.isArray(ad.positions) ? ad.positions : []) {
      if (isAdPositionKey(key)) taken[key] ??= { name: String(ad.name ?? ''), endAt: ad.endAt }
    }
  }
  return taken
}

export type AdImage = { url: string; width: number; height: number }

export type CustomAd = {
  id: string
  name: string
  url: string
  image: AdImage
  mobileImage: AdImage | null
  startAt: number
  endAt: number
}

export type NetworkUnit =
  | { network: 'adsense'; client: string; slot: string }
  /** `html` is null when optAd360 places the ad itself; the box only has an id. */
  | { network: 'optad360'; html: string | null }

export type AdSlotData = { ads: CustomAd[]; unit: NetworkUnit | null }
export type AdSlots = Partial<Record<AdPositionKey, AdSlotData>>

function adImage(value: unknown): AdImage | null {
  const doc = value && typeof value === 'object' ? (value as Doc) : null
  if (!doc || typeof doc.url !== 'string' || !doc.url) return null
  const width = Number(doc.width)
  const height = Number(doc.height)
  return width > 0 && height > 0 ? { url: doc.url, width, height } : null
}

function customAd(doc: Doc, now: number): CustomAd | null {
  const status = campaignStatus(doc, now)
  const soon = status === 'scheduled' && time(doc.startAt) <= now + UPCOMING_AD_MS
  const image = adImage(doc.image)
  if ((status !== 'live' && !soon) || !image || !isSafeNavUrl(doc.url)) return null
  return {
    id: String(doc.id),
    name: typeof doc.name === 'string' ? doc.name.trim() : '',
    url: doc.url.trim(),
    image,
    mobileImage: adImage(doc.mobileImage),
    startAt: time(doc.startAt),
    endAt: time(doc.endAt),
  }
}

export type NetworkScripts = {
  network: 'adsense' | 'optad360'
  /** In load order. */
  scripts: string[]
  adsenseClient: string | null
}

/** Scripts every public page loads. Null unless the chosen network is set up. */
export function networkScripts(settings: Doc | null): NetworkScripts | null {
  if (!settings || settings.adsEnabled === false) return null
  const network = normalizeAdNetwork(settings.network)
  if (network === 'adsense') {
    const client = parseAdsenseClient(settings.adsenseClient)
    if (!client) return null
    const src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`
    return { network, scripts: [src], adsenseClient: client }
  }
  if (network === 'optad360') {
    const main = parseOptadScript(settings.optadScript)
    if (!main) return null
    const consent = parseOptadScript(settings.optadCmpScript)
    return { network, scripts: consent ? [consent, main] : [main], adsenseClient: null }
  }
  return null
}

function unitRow(rows: unknown, position: AdPositionKey): Doc | undefined {
  return Array.isArray(rows) ? rows.find((row: Doc) => row?.position === position) : undefined
}

function networkUnit(settings: Doc | null, position: AdPositionKey): NetworkUnit | null {
  const active = networkScripts(settings)
  if (!settings || !active || !settings.networkPositions?.includes(position)) return null
  if (active.network === 'optad360') {
    return { network: 'optad360', html: parseUnitCode(unitRow(settings.optadUnits, position)?.code) }
  }
  const slot =
    parseAdsenseSlot(unitRow(settings.adsenseUnits, position)?.slot) ??
    parseAdsenseSlot(settings.adsenseSlot)
  return slot && active.adsenseClient
    ? { network: 'adsense', client: active.adsenseClient, slot }
    : null
}

export function buildAdSlots(settings: Doc | null, campaigns: Doc[], now: number): AdSlots {
  if (settings?.adsEnabled === false) return {}
  const prepared = campaigns.flatMap((doc) => {
    const ad = customAd(doc, now)
    return ad ? [{ ad, positions: Array.isArray(doc.positions) ? doc.positions : [] }] : []
  })
  const slots: AdSlots = {}
  for (const position of AD_POSITION_KEYS) {
    const ads = prepared
      .filter((entry) => entry.positions.includes(position))
      .map((entry) => entry.ad)
      // Running ads first; if there are too many, the ones ending first matter most.
      .sort((a, b) => Number(a.startAt > now) - Number(b.startAt > now) || a.endAt - b.endAt)
      .slice(0, MAX_ADS_PER_SLOT)
    const unit = networkUnit(settings, position)
    if (ads.length > 0 || unit) slots[position] = { ads, unit }
  }
  return slots
}

/** Value of `data-show`: an ad's index, the network, or nothing. */
export function initialShow(slot: AdSlotData, now: number): string {
  const live = slot.ads.findIndex((ad) => ad.startAt <= now && now < ad.endAt)
  return live >= 0 ? String(live) : slot.unit ? 'net' : 'none'
}
