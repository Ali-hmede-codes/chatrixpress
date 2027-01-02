/** Kept apart from `media.ts`, which loads sharp and cannot run in the browser. */
export const MEDIA_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const

export const isAllowedImageType = (type: string): boolean =>
  (MEDIA_ALLOWED_MIME_TYPES as readonly string[]).includes(type.toLowerCase())
