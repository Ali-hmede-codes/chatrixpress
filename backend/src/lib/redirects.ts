/**
 * Shared redirect path validation / canonicalization (docs/04 section 10.1,
 * docs/07 section 1.2). Used on save (hooks) and on lookup (server resolver)
 * so stored `from` rows and incoming request paths compare byte-identically
 * using standard percent-encoding (encodeURIComponent per path segment).
 */

import { isSafeRedirectFrom, isSafeRedirectTo } from './validation'

export { isSafeRedirectFrom, isSafeRedirectTo }

function splitSuffix(value: string): { path: string; suffix: string } {
  const queryIndex = value.indexOf('?')
  const hashIndex = value.indexOf('#')
  let cut = -1
  if (queryIndex !== -1) cut = queryIndex
  if (hashIndex !== -1 && (cut === -1 || hashIndex < cut)) cut = hashIndex
  if (cut === -1) return { path: value, suffix: '' }
  return { path: value.slice(0, cut), suffix: value.slice(cut) }
}

function safeDecodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

/**
 * Standard-encode every segment of a site-relative path. Arabic segments are
 * encoded once; already-encoded segments stay stable; malformed encoding is
 * returned unchanged (the caller validates safety separately).
 */
export function canonicalizePath(input: string): string {
  const raw = input.trim()
  if (!raw.startsWith('/')) return raw
  const { path } = splitSuffix(raw)
  if (path === '/') return '/'
  const segments = path.split('/')
  return segments
    .map((segment, index) => {
      if (index === 0) return ''
      if (!segment) return ''
      const decoded = safeDecodeSegment(segment)
      // Preserve malformed percent-encoding verbatim (never double-encode `%`).
      return decoded === null ? segment : encodeURIComponent(decoded)
    })
    .join('/')
}

/** Canonical stored form of a `from` path (trimmed, standard-encoded segments). */
export function normalizeRedirectFrom(value: string): string {
  return canonicalizePath(value.trim())
}

/**
 * Canonical stored form of a `to` target: relative paths are segment-encoded;
 * external https URLs are kept verbatim (trimmed).
 */
export function normalizeRedirectTo(value: string): string {
  const trimmed = value.trim()
  if (!trimmed.startsWith('/')) return trimmed
  const { path, suffix } = splitSuffix(trimmed)
  return `${canonicalizePath(path)}${suffix}`
}

/** Lookup key for an incoming request pathname (query/hash stripped, canonical). */
export function redirectLookupKey(pathname: string): string | null {
  const raw = pathname.trim()
  if (!raw.startsWith('/')) return null
  const { path } = splitSuffix(raw)
  const canonical = canonicalizePath(path)
  return isSafeRedirectFrom(canonical) ? canonical : null
}

/** Map stored redirect type to Next.js redirect helper semantics (308 vs 307). */
export function redirectKind(type: unknown): 'permanent' | 'temporary' {
  return type === '302' ? 'temporary' : 'permanent'
}

/** Public shape returned by the server-only resolver. */
export type ResolvedRedirect = {
  from: string
  to: string
  type: '301' | '302'
}
