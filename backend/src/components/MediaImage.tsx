import Image from 'next/image'

import { relativeMediaUrl } from '@/lib/urls'

type MediaSize = {
  url?: string | null
  width?: number | null
  height?: number | null
}

type MediaDocLike = {
  url?: string | null
  alt?: string | null
  caption?: string | null
  width?: number | null
  height?: number | null
  sizes?: Record<string, MediaSize | undefined> | null
}

const SIZE_FALLBACKS: Record<string, string[]> = {
  hero: ['large', 'xlarge', 'og', 'medium', 'original'],
  xlarge: ['xlarge', 'large', 'og', 'original'],
  large: ['large', 'xlarge', 'og', 'medium', 'original'],
  og: ['og', 'large', 'xlarge', 'original'],
  medium: ['medium', 'large', 'small', 'original'],
  small: ['small', 'medium', 'original'],
  thumbnail: ['thumbnail', 'square', 'small', 'original'],
  square: ['square', 'thumbnail', 'small', 'original'],
  original: ['original'],
}

export type ResolvedMediaImage = {
  src: string
  width: number
  height: number
  alt: string
}

/**
 * Choose the best available generated size (falling back gracefully) and
 * return a root-relative URL plus dimensions for next/image. Returns null when
 * the media doc has no usable URL.
 */
export function resolveMediaForDisplay(
  media: unknown,
  preferredSize: string = 'large',
  altOverride?: string | null,
): ResolvedMediaImage | null {
  if (!media || typeof media !== 'object' || Array.isArray(media)) return null
  const doc = media as MediaDocLike
  const order = SIZE_FALLBACKS[preferredSize] ?? [preferredSize, 'large', 'og', 'original']
  let src: string | null = null
  let width = 0
  let height = 0
  for (const name of order) {
    if (name === 'original') {
      const original = relativeMediaUrl(doc.url)
      if (original) {
        src = original
        width = Number(doc.width || 0)
        height = Number(doc.height || 0)
        break
      }
      continue
    }
    const size = doc.sizes?.[name]
    const url = relativeMediaUrl(size?.url)
    if (url) {
      src = url
      width = Number(size?.width || 0)
      height = Number(size?.height || 0)
      break
    }
  }
  if (!src) return null
  if (!width || !height) {
    width = Number(doc.width || 0) || 1200
    height = Number(doc.height || 0) || 675
  }
  const alt =
    (typeof altOverride === 'string' && altOverride.trim()) ||
    (typeof doc.alt === 'string' && doc.alt.trim()) ||
    (typeof doc.caption === 'string' && doc.caption.trim()) ||
    ''
  return { src, width, height, alt }
}

export function MediaImage({
  media,
  preferredSize = 'large',
  alt,
  sizes = '(max-width: 768px) 100vw, 800px',
  priority = false,
  className,
  cover = false,
  fit,
}: {
  media: unknown
  preferredSize?: string
  alt?: string | null
  sizes?: string
  priority?: boolean
  className?: string
  /** Fill a fixed aspect-ratio parent and crop with object-fit: cover. */
  cover?: boolean
  /** Fill a fixed frame without cropping by using object-fit: contain. */
  fit?: 'cover' | 'contain'
}) {
  const resolved = resolveMediaForDisplay(media, preferredSize, alt)
  if (!resolved) return null
  const objectFit = fit ?? (cover ? 'cover' : undefined)
  return (
    <Image
      src={resolved.src}
      alt={resolved.alt}
      width={resolved.width}
      height={resolved.height}
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : 'lazy'}
      className={className}
      style={{
        width: '100%',
        height: objectFit ? '100%' : 'auto',
        objectFit,
        borderRadius: 'var(--radius)',
      }}
    />
  )
}
