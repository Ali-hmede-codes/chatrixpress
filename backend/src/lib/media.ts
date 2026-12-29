import sharp from 'sharp'

import { relativeMediaUrl } from './urls'

/** Local media root: persistent volume in production, `.media` in development. */
export function resolveMediaStaticDir(): string {
  return (
    process.env.MEDIA_DIR ||
    (process.env.NODE_ENV === 'production' ? '/data/media' : './.media')
  )
}

export const MEDIA_MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const MEDIA_MIN_DIMENSION = 200
export const MEDIA_MAX_DIMENSION = 10000
export const MEDIA_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const

export type ImageInspection =
  | { ok: true; format: 'jpeg' | 'png' | 'webp' | 'avif'; width: number; height: number }
  | {
      ok: false
      code:
        | 'TOO_LARGE'
        | 'UNREADABLE'
        | 'UNSUPPORTED_FORMAT'
        | 'ANIMATED'
        | 'TOO_SMALL'
        | 'TOO_LARGE_DIMENSIONS'
      message: string
    }

/**
 * Validate the real uploaded bytes with sharp (docs/04 section 4). The picker
 * mime list is only a UX hint; this is the gate.
 */
export async function inspectImageBuffer(
  buffer: Buffer,
  declaredSize: number = buffer.length,
  minDimension: number = MEDIA_MIN_DIMENSION,
): Promise<ImageInspection> {
  if (!buffer || buffer.length === 0) {
    return { ok: false, code: 'UNREADABLE', message: 'تعذّرت قراءة ملف الصورة.' }
  }
  if (buffer.length > MEDIA_MAX_UPLOAD_BYTES || declaredSize > MEDIA_MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      code: 'TOO_LARGE',
      message: 'حجم الصورة يتجاوز الحد الأقصى 10 ميغابايت.',
    }
  }

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>
  try {
    meta = await sharp(buffer, { animated: true, failOn: 'error' }).metadata()
  } catch {
    return {
      ok: false,
      code: 'UNREADABLE',
      message: 'الملف ليس صورة صالحة أو أنه تالف.',
    }
  }

  const rawFormat = (meta.format || '').toLowerCase()
  let format: 'jpeg' | 'png' | 'webp' | 'avif'
  if (rawFormat === 'jpeg' || rawFormat === 'png' || rawFormat === 'webp') {
    format = rawFormat
  } else if (
    rawFormat === 'avif' ||
    (rawFormat === 'heif' && String((meta as { compression?: string }).compression || '') === 'av1')
  ) {
    format = 'avif'
  } else {
    return {
      ok: false,
      code: 'UNSUPPORTED_FORMAT',
      message: 'صيغة الصورة غير مدعومة. الصيغ المسموحة: JPEG وPNG وWebP وAVIF فقط.',
    }
  }

  const pages = typeof meta.pages === 'number' ? meta.pages : 1
  if (pages > 1) {
    return {
      ok: false,
      code: 'ANIMATED',
      message: 'الصور المتحركة أو متعددة الصفحات غير مدعومة.',
    }
  }

  const width = Number(meta.width || 0)
  const height = Number(meta.height || 0)
  if (!width || !height) {
    return { ok: false, code: 'UNREADABLE', message: 'تعذّرت قراءة أبعاد الصورة.' }
  }
  if (width < minDimension || height < minDimension) {
    return {
      ok: false,
      code: 'TOO_SMALL',
      message: `أبعاد الصورة صغيرة جدًا. الحد الأدنى ${minDimension} بكسل لكل بُعد.`,
    }
  }
  if (width > MEDIA_MAX_DIMENSION || height > MEDIA_MAX_DIMENSION) {
    return {
      ok: false,
      code: 'TOO_LARGE_DIMENSIONS',
      message: `أبعاد الصورة كبيرة جدًا. الحد الأقصى ${MEDIA_MAX_DIMENSION} بكسل لكل بُعد.`,
    }
  }

  return { ok: true, format, width, height }
}

type MediaSizeLike = {
  url?: string | null
  [key: string]: unknown
}

type MediaDocLike = {
  url?: string | null
  thumbnailURL?: string | null
  sizes?: Record<string, MediaSizeLike | undefined> | null
  [key: string]: unknown
}

/** Normalize Payload local-file URLs (absolute when serverURL is set) to root-relative. */
export function normalizeMediaUrls<T extends MediaDocLike>(doc: T): T {
  const next: MediaDocLike = { ...doc }
  if (typeof next.url === 'string') {
    next.url = relativeMediaUrl(next.url) ?? next.url
  }
  if (typeof next.thumbnailURL === 'string') {
    next.thumbnailURL = relativeMediaUrl(next.thumbnailURL) ?? next.thumbnailURL
  }
  if (next.sizes && typeof next.sizes === 'object') {
    const sizes: Record<string, MediaSizeLike | undefined> = {}
    for (const [name, size] of Object.entries(next.sizes)) {
      if (!size || typeof size !== 'object') {
        sizes[name] = size
        continue
      }
      sizes[name] = {
        ...size,
        url: typeof size.url === 'string' ? (relativeMediaUrl(size.url) ?? size.url) : size.url,
      }
    }
    next.sizes = sizes
  }
  return next as T
}

/** Relative URLs of the original file and all generated sizes (for purge targets). */
export function collectMediaUrls(doc: MediaDocLike | null | undefined): string[] {
  if (!doc) return []
  const urls = new Set<string>()
  const add = (value: unknown) => {
    if (typeof value !== 'string' || !value.trim()) return
    const normalized = relativeMediaUrl(value)
    if (normalized) urls.add(normalized)
  }
  add(doc.url)
  if (doc.sizes && typeof doc.sizes === 'object') {
    for (const size of Object.values(doc.sizes)) add(size?.url)
  }
  return Array.from(urls)
}

/** Headers for media file responses (docs/09 section 2). */
export function mediaResponseCacheHeaders(headers: Headers): Headers {
  headers.set('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400')
  headers.set('X-Content-Type-Options', 'nosniff')
  return headers
}
