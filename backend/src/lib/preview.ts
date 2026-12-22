/**
 * Preview URL and path helpers (docs/06 4.9, docs/11 section 3).
 *
 * The preview entrypoint requires BOTH a shared secret and an authenticated
 * staff session. The secret is a second factor, never the primary auth.
 */

import { timingSafeEqual } from 'node:crypto'

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/
const PREVIEW_MAX_PATH_LENGTH = 2048

export type PreviewTarget =
  | { kind: 'article'; id: string }
  | { kind: 'page'; slug: string }

/** Constant-time comparison of the preview secret. Fails closed when unset. */
export function previewSecretMatches(
  provided: unknown,
  expected: string | undefined = process.env.PREVIEW_SECRET,
): boolean {
  if (typeof provided !== 'string' || !provided || typeof expected !== 'string' || !expected) {
    return false
  }
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

/** Build a same-origin admin preview link. Returns null when no secret is configured. */
export function buildPreviewUrl(
  path: string,
  secret: string | undefined = process.env.PREVIEW_SECRET,
): string | null {
  if (!secret || typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
    return null
  }
  return `/next/preview?secret=${encodeURIComponent(secret)}&path=${encodeURIComponent(path)}`
}

/**
 * Parse an untrusted `path` preview parameter into a supported target.
 * Only canonical article and static-page paths are accepted; previews never
 * redirect to arbitrary routes or absolute URLs.
 */
export function parsePreviewTarget(rawPath: unknown): PreviewTarget | null {
  if (typeof rawPath !== 'string') return null
  const raw = rawPath.trim()
  if (
    !raw ||
    raw.length > PREVIEW_MAX_PATH_LENGTH ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    CONTROL_CHARS.test(raw)
  ) {
    return null
  }

  let url: URL
  try {
    url = new URL(raw, 'http://preview.invalid')
  } catch {
    return null
  }
  if (url.origin !== 'http://preview.invalid' || url.search || url.hash) return null

  const encodedSegments = url.pathname.split('/').filter(Boolean)
  if (encodedSegments.length === 0) return null

  const segments: string[] = []
  for (const segment of encodedSegments) {
    try {
      segments.push(decodeURIComponent(segment))
    } catch {
      return null
    }
  }

  if (segments[0] === 'article') {
    if (segments.length < 2) return null
    const id = segments[1]
    if (!/^[1-9]\d*$/.test(id)) return null
    return { kind: 'article', id }
  }

  if (segments.length !== 1) return null
  const slug = segments[0].trim()
  if (!slug) return null
  return { kind: 'page', slug }
}

/** Validate the redirect target of the preview-exit handler (no open redirect). */
export function safePreviewExitPath(value: unknown): string {
  if (typeof value !== 'string') return '/'
  const raw = value.trim()
  if (
    !raw ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    CONTROL_CHARS.test(raw)
  ) {
    return '/'
  }
  try {
    const url = new URL(raw, 'http://preview.invalid')
    if (url.origin !== 'http://preview.invalid' || url.username || url.password) return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}
