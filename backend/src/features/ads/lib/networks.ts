/**
 * AdSense and optAd360 input handling. Admins may paste either an ID or the
 * whole code their network gave them; only the checked parts are kept, and the
 * site builds its own tags from them. Pasted HTML is never printed as is.
 *
 * Formats come from the networks' own pages, listed in docs/26-ads.md.
 */

export const AD_NETWORKS = ['none', 'adsense', 'optad360'] as const
export type AdNetwork = (typeof AD_NETWORKS)[number]

export function normalizeAdNetwork(value: unknown): AdNetwork {
  return AD_NETWORKS.includes(value as AdNetwork) ? (value as AdNetwork) : 'none'
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** `ca-pub-…` from an ID, an ads.txt line or a pasted snippet. */
export function parseAdsenseClient(value: unknown): string | null {
  const match = /(?:^|[^a-z0-9])(?:ca-)?pub-(\d{10,20})(?!\d)/i.exec(text(value))
  return match ? `ca-pub-${match[1]}` : null
}

/** Ad unit number, from the number itself or from the pasted unit code. */
export function parseAdsenseSlot(value: unknown): string | null {
  const input = text(value)
  if (/^\d{6,20}$/.test(input)) return input
  return /data-ad-slot\s*=\s*["']?(\d{6,20})(?!\d)/i.exec(input)?.[1] ?? null
}

/** The https script address on optad360.io, from a URL or a pasted `<script>`. */
export function parseOptadScript(value: unknown): string | null {
  const input = text(value)
  const raw = /<script[^>]*\ssrc\s*=\s*["']([^"']+)["']/i.exec(input)?.[1] ?? input
  if (!raw || /[\s<>"']/.test(raw)) return null
  try {
    const url = new URL(raw.replace(/^(?:https?:)?\/\//i, 'https://'))
    const trusted = /(?:^|\.)optad360\.(?:io|com)$/.test(url.hostname)
    const plain = url.protocol === 'https:' && !url.username && !url.password && !url.port
    return trusted && plain && url.pathname.endsWith('.js') ? url.toString() : null
  } catch {
    return null
  }
}

const escapeAttribute = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const UNIT_TAG = /^<(ins|div)((?:\s+[a-z][a-z0-9-]*(?:\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))?)*)\s*>\s*<\/\1\s*>\s*/i
const UNIT_ATTRIBUTE = /([a-z][a-z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/gi

/**
 * Rebuild the empty `<ins>`/`<div>` boxes of an optAd360 unit code, keeping
 * only class, id and data-* attributes. Null when it holds anything else.
 */
export function parseUnitCode(value: unknown): string | null {
  let rest = text(value).replace(/<!--[\s\S]*?-->/g, '').trim()
  if (!rest) return null
  let html = ''
  while (rest) {
    const tag = UNIT_TAG.exec(rest)
    if (!tag) return null
    let attributes = ''
    for (const [, name, double, single] of tag[2].matchAll(UNIT_ATTRIBUTE)) {
      const key = name.toLowerCase()
      if (key === 'style') continue
      if (key !== 'class' && key !== 'id' && !key.startsWith('data-')) return null
      attributes += ` ${key}="${escapeAttribute((double ?? single ?? '').replace(/&amp;/g, '&'))}"`
    }
    const name = tag[1].toLowerCase()
    html += `<${name}${attributes}></${name}>`
    rest = rest.slice(tag[0].length)
  }
  return html
}

const ADS_TXT_RECORD = /^[a-z0-9.-]+\.[a-z]{2,}\s*,\s*[^,\s]+\s*,\s*(?:DIRECT|RESELLER)\s*(?:,\s*[a-z0-9]+\s*)?$/i
const ADS_TXT_VARIABLE = /^[a-z]+\s*=\s*\S.*$/i

/** Number of the first line that is not valid ads.txt, or null. */
export function firstBadAdsTxtLine(value: unknown): number | null {
  const index = text(value)
    .split(/\r?\n/)
    .findIndex((line) => {
      const content = line.split('#')[0].trim()
      return content && !ADS_TXT_RECORD.test(content) && !ADS_TXT_VARIABLE.test(content)
    })
  return index === -1 ? null : index + 1
}

/** The ads.txt file: Google's line when an AdSense ID is saved, then the pasted lines. */
export function buildAdsTxt(settings: Record<string, unknown>): string {
  const client = parseAdsenseClient(settings.adsenseClient)
  const lines = [
    ...(client ? [`google.com, ${client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0`] : []),
    ...text(settings.adsTxt).split(/\r?\n/).map((line) => line.trim()),
  ]
  const seen = new Set<string>()
  const kept = lines.filter((line) => {
    const key = line.split('#')[0].replace(/\s+/g, '').toLowerCase()
    if (!line || (key && seen.has(key))) return false
    if (key) seen.add(key)
    return true
  })
  return kept.length > 0 ? `${kept.join('\n')}\n` : ''
}
