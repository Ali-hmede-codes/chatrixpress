/**
 * Staff draft-preview data access. Never bypasses access control: preview
 * reads use the authenticated staff user with `overrideAccess: false`.
 */

import config from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { getUserId, getUserRole, type StaffRole } from '@/access'

import {
  findPublishedArticleById,
  findPublishedPageBySlug,
  type AnyDoc,
} from './public'
import type { PreviewTarget } from './preview'
import { articlePath, pagePath } from './urls'

export type PreviewUser = {
  id: string | number
  role: StaffRole
  [key: string]: unknown
}

export type PreviewContext = {
  /** True when Next draft mode is enabled for this request. */
  enabled: boolean
  /** Authenticated staff user; null for anonymous or non-staff sessions. */
  user: PreviewUser | null
}

async function payloadClient(): Promise<Payload> {
  return getPayload({ config })
}

/**
 * Request-memoized preview auth check. Draft mode alone is not trusted:
 * a valid staff session with a known role is also required to read drafts.
 */
export const getPreviewContext = cache(async (): Promise<PreviewContext> => {
  const { isEnabled } = await draftMode()
  if (!isEnabled) return { enabled: false, user: null }

  try {
    const payload = await payloadClient()
    const { user } = await payload.auth({ headers: await headers() })
    const id = getUserId(user)
    const role = getUserRole(user)
    if (id === null || !role) return { enabled: true, user: null }
    return { enabled: true, user: user as unknown as PreviewUser }
  } catch (error) {
    console.error('[preview] staff auth failed; falling back to public content.', error)
    return { enabled: true, user: null }
  }
})

/** Fetch the latest draft (or published) article as the given staff user. */
export async function findPreviewArticleById(
  id: string | number,
  user: PreviewUser,
): Promise<AnyDoc | null> {
  try {
    const payload = await payloadClient()
    const doc = (await payload.findByID({
      collection: 'articles',
      id,
      draft: true,
      depth: 2,
      overrideAccess: false,
      user: user as never,
      disableErrors: true,
    })) as AnyDoc | null
    return doc && doc.id !== undefined ? doc : null
  } catch {
    return null
  }
}

/** Fetch the latest draft (or published) page as the given staff user. */
export async function findPreviewPageBySlug(
  slug: string,
  user: PreviewUser,
): Promise<AnyDoc | null> {
  if (!slug || user.role !== 'admin') return null
  try {
    const payload = await payloadClient()
    if (user.role !== 'admin') return null
    const result = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      draft: true,
      depth: 2,
      limit: 1,
      pagination: false,
      overrideAccess: false,
      user: user as never,
    })
    const doc = result.docs[0] as unknown as AnyDoc | undefined
    return doc ?? null
  } catch {
    return null
  }
}

/**
 * Resolve and authorize a preview target, returning its canonical path.
 * The returned path is built from the stored document, never from the raw
 * query parameter, so the redirect cannot become an open redirect.
 */
export async function authorizePreviewTarget(
  payload: Payload,
  target: PreviewTarget,
  user: PreviewUser,
): Promise<string | null> {
  try {
    if (target.kind === 'article') {
      const doc = (await payload.findByID({
        collection: 'articles',
        id: target.id,
        draft: true,
        depth: 0,
        overrideAccess: false,
        user: user as never,
        disableErrors: true,
      })) as AnyDoc | null
      if (!doc || doc.id === undefined) return null
      return articlePath({
        id: doc.id as string | number,
        slug: typeof doc.slug === 'string' ? doc.slug : '',
      })
    }

    const result = await payload.find({
      collection: 'pages',
      where: { slug: { equals: target.slug } },
      draft: true,
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: false,
      user: user as never,
    })
    const doc = result.docs[0] as unknown as AnyDoc | undefined
    if (!doc || typeof doc.slug !== 'string' || !doc.slug) return null
    return pagePath(doc.slug)
  } catch {
    return null
  }
}

/**
 * Load the article for a public route. In authorized preview mode the latest
 * draft is returned; otherwise only a published article can be returned.
 */
export async function loadArticleForRender(
  id: string | number,
): Promise<{ article: AnyDoc | null; previewing: boolean }> {
  const preview = await getPreviewContext()
  if (preview.user) {
    const draft = await findPreviewArticleById(id, preview.user)
    if (draft) return { article: draft, previewing: true }
  }
  return { article: await findPublishedArticleById(id), previewing: false }
}

/** Same as loadArticleForRender for static pages. */
export async function loadPageForRender(
  slug: string,
): Promise<{ page: AnyDoc | null; previewing: boolean }> {
  const preview = await getPreviewContext()
  if (preview.user) {
    const draft = await findPreviewPageBySlug(slug, preview.user)
    if (draft) return { page: draft, previewing: true }
  }
  return { page: await findPublishedPageBySlug(slug), previewing: false }
}
