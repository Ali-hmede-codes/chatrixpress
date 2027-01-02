/**
 * Public author directory/profile helpers.
 *
 * Users are an auth collection, so the public REST surface stays closed. These
 * server-only helpers use the Local API with a narrow `publicAuthorLookup`
 * context and project only public profile fields (never email, password,
 * sessions, login attempts, etc.). `/api/users` remains admin-only.
 */

import {
  getPublicPayload,
  PUBLIC_READ,
  relationDoc,
  type AnyDoc,
} from './public'
import { cachedPublicRead } from './public-cache'
import { authorPath } from './urls'
import type { Where } from 'payload'
import { cache } from 'react'

export type PublicAuthor = {
  id: string | number
  name: string
  jobTitle: string
  bio: string
  avatar: AnyDoc | null
  publishedCount: number
  href: string
}

const STAFF_ROLES = ['admin', 'author'] as const

const PUBLIC_AUTHOR_SELECT = {
  name: true,
  jobTitle: true,
  bio: true,
  avatar: true,
} as const

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

async function countPublishedByAuthor(id: string | number): Promise<number> {
  try {
    return await cachedPublicRead(`author-count:${id}`, async () => {
      const payload = await getPublicPayload()
      const result = await payload.count({
        collection: 'articles',
        where: {
          and: [
            { _status: { equals: 'published' } },
            { publishedAt: { less_than_equal: new Date().toISOString() } },
            { author: { equals: id } },
          ],
        },
        ...PUBLIC_READ,
      })
      return result.totalDocs
    })
  } catch (error) {
    console.error('[authors] published count failed.', error)
    return 0
  }
}

function toPublicAuthor(doc: AnyDoc, publishedCount: number): PublicAuthor {
  const name = text(doc.name) || 'كاتب'
  return {
    id: doc.id,
    name,
    jobTitle: text(doc.jobTitle),
    bio: text(doc.bio),
    avatar: relationDoc(doc.avatar),
    publishedCount,
    href: authorPath({ id: doc.id, name }),
  }
}

async function readStaffUsers(ids?: Array<string | number>): Promise<AnyDoc[]> {
  const where: Where =
    ids && ids.length > 0
      ? {
          and: [
            { role: { in: [...STAFF_ROLES] } },
            { id: { in: ids } },
          ],
        }
      : { role: { in: [...STAFF_ROLES] } }
  try {
    return await cachedPublicRead(`authors:${ids?.join(',') ?? ''}`, async () => {
      const payload = await getPublicPayload()
      const result = await payload.find({
        collection: 'users',
        where,
        limit: 1000,
        pagination: false,
        depth: 1,
        sort: 'name',
        select: PUBLIC_AUTHOR_SELECT,
        ...PUBLIC_READ,
        context: {
          publicAuthorLookup: true,
          ...(ids && ids.length > 0 ? { publicAuthorIds: ids } : {}),
        },
      })
      return result.docs as unknown as AnyDoc[]
    })
  } catch (error) {
    console.error('[authors] staff lookup failed.', error)
    return []
  }
}

/** Public author by user id; only staff with at least one published article. */
export async function findPublicAuthorById(
  id: string | number,
): Promise<PublicAuthor | null> {
  if (typeof id !== 'string' && typeof id !== 'number') return null
  if (String(id).trim().length === 0) return null
  const users = await readStaffUsers([id])
  const user = users.find((entry) => String(entry.id) === String(id))
  if (!user) return null
  const publishedCount = await countPublishedByAuthor(user.id)
  if (publishedCount === 0) return null
  return toPublicAuthor(user, publishedCount)
}

export type StaffByline = {
  name: string
  jobTitle: string
  bio: string
  avatar: AnyDoc | null
  /** Null when this person has no public page: no published article yet. */
  href: string | null
}

/**
 * Names, pictures and short profiles for a list of staff ids, also without
 * published articles. An article's own `author` is only an id on public pages.
 */
export async function findStaffBylines(
  ids: Array<string | number>,
): Promise<Map<string, StaffByline>> {
  const unique = [...new Set(ids)].sort()
  // An empty id list would read every staff account.
  if (unique.length === 0) return new Map()
  const users = await readStaffUsers(unique)
  const entries = await Promise.all(
    users.map(async (user) => {
      const author = toPublicAuthor(user, await countPublishedByAuthor(user.id))
      const { name, jobTitle, bio, avatar, publishedCount, href } = author
      return [
        String(user.id),
        { name, jobTitle, bio, avatar, href: publishedCount > 0 ? href : null },
      ] as const
    }),
  )
  return new Map(entries)
}

/**
 * Staff with published works, ordered by output then name. Only the requested
 * number of cards is returned for homepage use; the directory returns all.
 */
async function loadPublicAuthors(limit?: number): Promise<PublicAuthor[]> {
  const users = await readStaffUsers()
  const authors = await Promise.all(
    users.map(async (user) => {
      const publishedCount = await countPublishedByAuthor(user.id)
      return publishedCount > 0 ? toPublicAuthor(user, publishedCount) : null
    }),
  )
  const withWorks = authors.filter((author): author is PublicAuthor => author !== null)
  withWorks.sort(
    (a, b) =>
      b.publishedCount - a.publishedCount ||
      a.name.localeCompare(b.name, 'ar'),
  )
  if (typeof limit === 'number' && Number.isFinite(limit) && limit > 0) {
    return withWorks.slice(0, Math.trunc(limit))
  }
  return withWorks
}

/** Request-memoized public author list for pages that share it. */
export const listPublicAuthors = cache(loadPublicAuthors)
