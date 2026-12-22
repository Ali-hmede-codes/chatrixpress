/**
 * Server-only redirect resolver (docs/04 section 10.1, docs/07 section 7.1).
 * Reads at most one redirect row through the Local API with
 * `overrideAccess: false` (never `true`): the redirects `read` access function
 * only allows an admin user or the narrow `redirectResolver` context, which
 * further constrains results to the exact `from` path being looked up.
 * One hop only: targets are returned verbatim and never followed server-side.
 */

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import {
  isSafeRedirectTo,
  redirectLookupKey,
  type ResolvedRedirect,
} from './redirects'

export type { ResolvedRedirect } from './redirects'
export { redirectKind } from './redirects'

export async function findRedirectByFrom(
  rawPath: string,
  options: { payload?: Payload } = {},
): Promise<ResolvedRedirect | null> {
  const key = redirectLookupKey(rawPath)
  if (!key) return null

  try {
    const payload = options.payload ?? (await getPayload({ config }))
    const result = await payload.find({
      collection: 'redirects',
      where: { from: { equals: key } },
      limit: 1,
      pagination: false,
      depth: 0,
      overrideAccess: false,
      user: null,
      context: {
        redirectResolver: true,
        redirectFrom: key,
      },
    })
    const doc = result.docs[0] as unknown as Record<string, unknown> | undefined
    if (!doc) return null
    const from = doc.from
    const to = doc.to
    if (typeof from !== 'string' || typeof to !== 'string') return null
    if (!isSafeRedirectTo(to)) {
      console.error('[redirects] Ignoring row with unsafe target during resolution.')
      return null
    }
    if (from === to) return null
    return {
      from,
      to,
      type: doc.type === '302' ? '302' : '301',
    }
  } catch (error) {
    console.error('[redirects] Lookup failed; treating as no redirect.', error)
    return null
  }
}
