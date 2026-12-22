import { APIError } from 'payload'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  Where,
} from 'payload'

import { getUserId, isAdminUser } from '../access'
import { purgeUrls } from '../lib/cloudflare'
import { AUTHORS_INDEX_PATH, articlePath, authorPath } from '../lib/urls'

async function countUsers(req: Parameters<CollectionBeforeChangeHook>[0]['req']): Promise<number> {
  const result = await req.payload.count({ collection: 'users', overrideAccess: true, req })
  return result.totalDocs
}

async function countOtherAdmins(
  req: Parameters<CollectionBeforeChangeHook>[0]['req'],
  excludeId?: string | number,
): Promise<number> {
  const where: Where = excludeId
    ? { and: [{ role: { equals: 'admin' } }, { id: { not_equals: excludeId } }] }
    : { role: { equals: 'admin' } }
  const result = await req.payload.count({ collection: 'users', where, overrideAccess: true, req })
  return result.totalDocs
}

/**
 * First-user bootstrap + role protection (docs/04 section 3, docs/05).
 * - Zero users: the first created account is always an admin.
 * - Non-admins can never create or change a role.
 * - The last admin cannot be demoted.
 */
export const enforceUserRoleRules: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  const admin = isAdminUser(req.user)

  if (operation === 'create') {
    const total = await countUsers(req)
    if (total === 0) {
      data.role = 'admin'
    } else if (!admin) {
      // Access control should already reject this; fail closed on role.
      data.role = 'author'
    } else if (data.role !== 'admin' && data.role !== 'author') {
      data.role = 'author'
    }
    return data
  }

  if (operation === 'update') {
    if (!admin) {
      if (data.role !== undefined && data.role !== originalDoc?.role) {
        throw new APIError('لا تملك صلاحية تغيير الدور.', 403)
      }
      // Keep the stored role explicitly: removing the key from an update payload
      // makes Payload's required-field validation reject the whole update.
      if (originalDoc?.role !== undefined) {
        data.role = originalDoc.role
      }
      return data
    }

    const wasAdmin = originalDoc?.role === 'admin'
    const nextRole = data.role
    if (wasAdmin && nextRole !== undefined && nextRole !== 'admin') {
      const others = await countOtherAdmins(req, originalDoc.id)
      if (others === 0) {
        throw new APIError('لا يمكن إزالة دور آخر مسؤول في الموقع. عيّن مسؤولاً آخر أولاً.', 400)
      }
    }
    if (nextRole !== undefined && nextRole !== 'admin' && nextRole !== 'author') {
      throw new APIError('الدور غير صالح.', 400)
    }
  }

  return data
}

/**
 * Guard deletion: never delete the last admin, and never delete a user who
 * still owns articles (reassign articles first).
 */
export const protectUserDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const target = await req.payload.findByID({
    collection: 'users',
    id,
    depth: 0,
    overrideAccess: true,
    req,
  })

  if (target?.role === 'admin') {
    const others = await countOtherAdmins(req, id)
    if (others === 0) {
      throw new APIError('لا يمكن حذف آخر مسؤول في الموقع.', 400)
    }
  }

  const owned = await req.payload.count({
    collection: 'articles',
    where: { author: { equals: id } },
    overrideAccess: true,
    req,
  })
  if (owned.totalDocs > 0) {
    throw new APIError(
      'لا يمكن حذف مستخدم يملك مقالات. أعد تعيين مقالاته إلى مستخدم آخر أولاً.',
      400,
    )
  }
}

/** Reject anonymous registration once at least one account exists. */
export async function canCreateUser(req: {
  user?: unknown
  payload: { count: (args: Record<string, unknown>) => Promise<{ totalDocs: number }> }
}): Promise<boolean> {
  if (isAdminUser(req.user)) return true
  const result = await req.payload.count({ collection: 'users', overrideAccess: true })
  return result.totalDocs === 0
}

export function isSelfOrAdmin(user: unknown, targetId: string | number): boolean {
  if (isAdminUser(user)) return true
  const id = getUserId(user)
  return id !== null && String(id) === String(targetId)
}

type PublicProfileDoc = {
  id?: string | number
  name?: unknown
  jobTitle?: unknown
  bio?: unknown
  avatar?: unknown
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function relationKey(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return String(id)
  }
  return ''
}

function profileSignature(doc: PublicProfileDoc | null | undefined): string {
  if (!doc) return ''
  return [
    textOf(doc.name),
    textOf(doc.jobTitle),
    textOf(doc.bio),
    relationKey(doc.avatar),
  ].join('\u0000')
}

/**
 * Public author pages and article author boxes depend on live profile fields.
 * Purge the author page/directory, homepage, sitemap and authored articles when
 * the public profile changes. Never runs for ordinary login/session updates.
 */
export const purgeAuthorPublicAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (operation !== 'update') return doc
  const before = (previousDoc ?? null) as PublicProfileDoc | null
  const after = (doc ?? null) as PublicProfileDoc | null
  if (profileSignature(before) === profileSignature(after)) return doc

  try {
    const targets = new Set<string>(['/', '/sitemap.xml', AUTHORS_INDEX_PATH])
    const id = after?.id ?? before?.id
    if (before?.id !== undefined && before?.name) {
      targets.add(authorPath({ id: before.id, name: textOf(before.name) }))
    }
    if (after?.id !== undefined && after?.name) {
      targets.add(authorPath({ id: after.id, name: textOf(after.name) }))
    }
    if (id !== undefined && id !== null) {
      const articles = await req.payload.find({
        collection: 'articles',
        where: { author: { equals: id } },
        limit: 1000,
        pagination: false,
        depth: 0,
        overrideAccess: true,
        req,
      })
      for (const article of articles.docs as unknown as Array<{
        _status?: string
        slug?: string
        id?: string | number
      }>) {
        if (article._status !== 'published') continue
        if (!article.slug) continue
        targets.add(articlePath({ id: article.id ?? '', slug: article.slug }))
      }
    }
    const result = await purgeUrls(targets)
    if (!result.ok) {
      console.error('[users] author purge failed; edge TTL fallback applies.')
    }
  } catch (error) {
    console.error('[users] author purge handling failed; edge TTL fallback applies.', error)
  }
  return doc
}

export const purgeAuthorPublicAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  try {
    const record = (doc ?? null) as PublicProfileDoc | null
    if (!record?.id) return doc
    const targets = new Set<string>(['/', '/sitemap.xml', AUTHORS_INDEX_PATH])
    if (record.name) {
      targets.add(authorPath({ id: record.id, name: textOf(record.name) }))
    }
    const result = await purgeUrls(targets)
    if (!result.ok) {
      console.error('[users] author delete purge failed; edge TTL fallback applies.')
    }
  } catch (error) {
    console.error('[users] author delete purge handling failed.', error)
  }
  return doc
}
