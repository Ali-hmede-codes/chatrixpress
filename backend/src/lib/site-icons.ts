import type { Metadata, MetadataRoute } from 'next'

/**
 * One icon set for every ChatrixPress surface (public pages and Payload admin).
 * The files in `public/` are the default. An admin can override the browser and
 * home-screen icon by selecting a square PNG in Site Settings → Favicon; the
 * same paths then serve that upload (see `app/site-icon/[file]/route.ts`).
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

/** Internal route that answers every path above. */
export const SITE_ICON_ROUTE = '/site-icon'

const SITE_ICON_FILES = new Set<string>(Object.values(SITE_ICON_PATHS).map((url) => url.slice(1)))

export function isSiteIconFile(file: string): boolean {
  return SITE_ICON_FILES.has(file)
}

/** `beforeFiles` rewrites: they must win over the same files in `public/`. */
export const siteIconRewrites = Object.values(SITE_ICON_PATHS).map((source) => ({
  source,
  destination: `${SITE_ICON_ROUTE}${source}`,
}))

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

function hasUploadedFavicon(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { url } = value as { url?: unknown }
  return typeof url === 'string' && url.trim() !== ''
}

/**
 * Changes only when another icon is chosen or its file is replaced. Browsers
 * keep icons for a long time, so a new icon needs a new address, while Google
 * wants an address that otherwise stays the same.
 */
export function faviconVersion(favicon: unknown): string {
  if (!favicon || typeof favicon !== 'object') return ''
  const { id, filesize } = favicon as { id?: unknown; filesize?: unknown }
  return [id, filesize]
    .filter((part) => typeof part === 'string' || typeof part === 'number')
    .join('-')
}

function versioned(path: string, favicon: unknown): string {
  const version = faviconVersion(favicon)
  return version ? `${path}?v=${encodeURIComponent(version)}` : path
}

/**
 * Return the admin-selected favicon when present, otherwise the default brand
 * set. Keeping this pure lets public metadata and admin metadata resolve the
 * same result from their separately loaded site settings.
 */
export function resolveSiteIcons(favicon: unknown): NonNullable<Metadata['icons']> {
  if (!hasUploadedFavicon(favicon)) return siteIcons
  const png = (path: string, size: number) => ({
    url: versioned(path, favicon),
    type: FAVICON_MIME_TYPE,
    sizes: `${size}x${size}`,
  })
  return {
    icon: [
      { url: versioned(SITE_ICON_PATHS.ico, favicon), sizes: '16x16 32x32 48x48' },
      png(SITE_ICON_PATHS.png48, 48),
      png(SITE_ICON_PATHS.png192, 192),
    ],
    apple: [png(SITE_ICON_PATHS.apple, 180)],
  }
}

/** The install manifest uses the uploaded file when set, or the default set. */
export function resolveManifestIcons(
  favicon: unknown,
): NonNullable<MetadataRoute.Manifest['icons']> {
  if (!hasUploadedFavicon(favicon)) return siteManifestIcons
  // No maskable entry: an upload may not have the safe margin Android crops.
  return siteManifestIcons
    .filter((icon) => icon.purpose === 'any')
    .map((icon) => ({ ...icon, src: versioned(icon.src, favicon) }))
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
