/**
 * Server-only helpers for applying stored redirect rows from route handlers.
 * Redirects are always one hop: targets are returned verbatim by
 * findRedirectByFrom and never resolved again.
 */

import { permanentRedirect, redirect } from 'next/navigation'

import { redirectKind, type ResolvedRedirect } from './redirects'
import { findRedirectByFrom } from './redirects.server'
export { decodeRouteSegment } from './route-segment'

/** Apply a resolved redirect row as a 308 (301) or 307 (302). Throws NEXT_REDIRECT. */
export function applyRedirectRow(row: ResolvedRedirect): never {
  if (redirectKind(row.type) === 'permanent') {
    permanentRedirect(row.to)
  }
  redirect(row.to)
}

/**
 * Look up a stored redirect for a request path and apply it.
 * Returns false when no redirect row matches (the caller should 404).
 */
export async function tryRedirect(lookupPath: string): Promise<boolean> {
  const row = await findRedirectByFrom(lookupPath)
  if (!row) return false
  applyRedirectRow(row)
  return true
}

/** Build an encoded site-relative path for redirect lookups. */
export function encodedLookupPath(segments: string[], prefix = ''): string {
  const encoded = segments.map((segment) => encodeURIComponent(segment)).join('/')
  return `${prefix}/${encoded}`.replace(/\/{2,}/g, '/')
}
