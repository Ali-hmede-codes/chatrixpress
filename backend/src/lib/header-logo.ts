export const HEADER_LOGO_ASPECTS = ['original', '1:1', '4:3', '16:9'] as const

export type HeaderLogoAspect = (typeof HEADER_LOGO_ASPECTS)[number]

export const HEADER_LOGO_ASPECT_OPTIONS: { label: string; value: HeaderLogoAspect }[] = [
  { label: 'أبعاد الشعار الأصلية (تلقائي)', value: 'original' },
  { label: 'مربع (1:1)', value: '1:1' },
  { label: 'أفقي (4:3)', value: '4:3' },
  { label: 'عريض (16:9)', value: '16:9' },
]

const PRESET_RATIOS: Record<Exclude<HeaderLogoAspect, 'original'>, string> = {
  '1:1': '1 / 1',
  '4:3': '4 / 3',
  '16:9': '16 / 9',
}

export function normalizeHeaderLogoAspect(value: unknown): HeaderLogoAspect {
  return typeof value === 'string' && (HEADER_LOGO_ASPECTS as readonly string[]).includes(value)
    ? (value as HeaderLogoAspect)
    : 'original'
}

function positiveSize(value: unknown): number | null {
  const size = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(size) && size > 0 ? size : null
}

/**
 * CSS aspect-ratio value for the header logo frame. The original option uses
 * the uploaded media dimensions so any logo shape is displayed without crop.
 */
export function headerLogoAspectRatio(value: unknown, logo: unknown): string {
  const aspect = normalizeHeaderLogoAspect(value)
  if (aspect !== 'original') return PRESET_RATIOS[aspect]

  if (logo && typeof logo === 'object' && !Array.isArray(logo)) {
    const doc = logo as { width?: unknown; height?: unknown }
    const width = positiveSize(doc.width)
    const height = positiveSize(doc.height)
    if (width !== null && height !== null) return `${width} / ${height}`
  }

  return '1 / 1'
}

/** The site name is the fallback without a logo, but may be hidden with one. */
export function headerShowsSiteName(value: unknown, hasLogo: boolean): boolean {
  return !hasLogo || value !== false
}
