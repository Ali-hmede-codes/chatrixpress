import type { Metadata, MetadataRoute } from 'next'

/**
 * One icon set for every ChatrixPress surface (public pages and Payload admin).
 * The files in `public/` are the default. An admin can override the browser and
 * home-screen icon by selecting a square PNG in Site Settings → Favicon.
 * The mark is the hamza-alef from the uploaded أثر LINE logo, white on the
 * logo's brand red, with a simplified single glyph so it stays legible at 16px.
 */
export const SITE_MANIFEST_PATH = '/manifest.webmanifest'

export const SITE_ICON_PATHS = {
  ico: '/favicon.ico',
  svg: '/favicon.svg',
  png16: '/favicon-16x16.png',
  png32: '/favicon-32x32.png',
  png48: '/favicon-48x48.png',
  png192: '/icon-192x192.png',
  png512: '/icon-512x512.png',
  maskable512: '/icon-maskable-512x512.png',
  apple: '/apple-touch-icon.png',
} as const

export const siteIcons = {
  icon: [
    { url: SITE_ICON_PATHS.ico, sizes: 'any' },
    { url: SITE_ICON_PATHS.svg, type: 'image/svg+xml', sizes: 'any' },
    { url: SITE_ICON_PATHS.png16, type: 'image/png', sizes: '16x16' },
    { url: SITE_ICON_PATHS.png32, type: 'image/png', sizes: '32x32' },
    { url: SITE_ICON_PATHS.png48, type: 'image/png', sizes: '48x48' },
    { url: SITE_ICON_PATHS.png192, type: 'image/png', sizes: '192x192' },
  ],
  apple: [{ url: SITE_ICON_PATHS.apple, type: 'image/png', sizes: '180x180' }],
} satisfies NonNullable<Metadata['icons']>

export const FAVICON_MIN_DIMENSION = 192
export const FAVICON_RECOMMENDED_DIMENSION = 512
export const FAVICON_MIME_TYPE = 'image/png'

export type FaviconMediaLike = {
  url?: string | null
  mimeType?: string | null
  width?: number | null
  height?: number | null
}

export const siteManifestIcons = [
  {
    src: SITE_ICON_PATHS.png192,
    sizes: '192x192',
    type: 'image/png',
    purpose: 'any',
  },
  {
    src: SITE_ICON_PATHS.png512,
    sizes: '512x512',
    type: 'image/png',
    purpose: 'any',
  },
  {
    src: SITE_ICON_PATHS.maskable512,
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable',
  },
] satisfies NonNullable<MetadataRoute.Manifest['icons']>

function asFaviconMedia(value: unknown): FaviconMediaLike | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const url = typeof record.url === 'string' ? record.url.trim() : ''
  if (!url) return null
  return {
    url,
    mimeType: typeof record.mimeType === 'string' ? record.mimeType : null,
    width: typeof record.width === 'number' ? record.width : null,
    height: typeof record.height === 'number' ? record.height : null,
  }
}

function iconSize(width: number | null | undefined, height: number | null | undefined): string | undefined {
  if (!Number.isFinite(width) || !Number.isFinite(height) || !width || !height) return undefined
  return `${Math.round(width)}x${Math.round(height)}`
}

/**
 * Return the admin-selected favicon when present and valid, otherwise the
 * default brand set. Keeping this pure lets public metadata and admin metadata
 * resolve the same result from their separately loaded site settings.
 */
export function resolveSiteIcons(favicon: unknown): NonNullable<Metadata['icons']> {
  const media = asFaviconMedia(favicon)
  if (!media?.url) return siteIcons
  const entry: { url: string; type?: string; sizes?: string } = { url: media.url }
  if (media.mimeType) entry.type = media.mimeType
  const sizes = iconSize(media.width, media.height)
  if (sizes) entry.sizes = sizes
  return { icon: [entry], apple: [entry] }
}

/** The install manifest uses the uploaded file when set, or the default set. */
export function resolveManifestIcons(
  favicon: unknown,
): NonNullable<MetadataRoute.Manifest['icons']> {
  const media = asFaviconMedia(favicon)
  if (!media?.url) return siteManifestIcons
  return [
    {
      src: media.url,
      type: media.mimeType || FAVICON_MIME_TYPE,
      sizes: iconSize(media.width, media.height) ?? 'any',
      purpose: 'any',
    },
  ]
}

/** Server-side validation for the media chosen in Site Settings → Favicon. */
export function faviconValidationError(media: FaviconMediaLike | null | undefined): string | null {
  if (!media) {
    return 'لم يتم العثور على ملف الأيقونة المختار. ارفع صورة جديدة من الوسائط ثم اخترها.'
  }
  if (media.mimeType !== FAVICON_MIME_TYPE) {
    return 'يجب أن تكون أيقونة الموقع صورة PNG. ارفع نسخة PNG ثم اخترها.'
  }
  const width = Number(media.width)
  const height = Number(media.height)
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width !== height ||
    width < FAVICON_MIN_DIMENSION
  ) {
    return `يجب أن تكون أيقونة الموقع مربعة، وبعرض وارتفاع ${FAVICON_MIN_DIMENSION} بكسل على الأقل. المقاس الموصى به ${FAVICON_RECOMMENDED_DIMENSION}×${FAVICON_RECOMMENDED_DIMENSION}.`
  }
  return null
}
