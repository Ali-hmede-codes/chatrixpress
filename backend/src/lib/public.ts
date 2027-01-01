/**
 * Public read helpers used by server components and route handlers.
 * Every public read goes through the Local API with `overrideAccess: false`
 * and `user: null` so collection access rules (published-only) are enforced
 * (docs/04, docs/05, docs/11). Never use overrideAccess: true on public paths.
 */

import { calculateReadingTime } from '@/features/reading-time/lib/readingTime'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import type { FeatureFlags } from './flags'
import { getFeatureFlags } from './flags.server'
import {
  getCategorySlugPath,
  type CategoryNode,
} from './categories'
import {
  resolveSiteSeoSettings,
  type SiteSeoSettings,
} from './seo/effective'
import { cachedPublicRead } from './public-cache'
import { getServerUrl } from './urls'
import { findInlineVideoBlock } from './video'

export type AnyDoc = Record<string, any> & { id: string | number }

export const PUBLIC_READ = {
  overrideAccess: false,
  user: null,
} as const

export async function getPublicPayload(): Promise<Payload> {
  return getPayload({ config })
}

export type SiteContext = {
  site: SiteSeoSettings
  rawSite: AnyDoc | null
  baseUrl: string
  ogLocale: string | null
}

/** Read site-settings once per request and normalize into SEO settings. */
async function loadSiteContext(): Promise<SiteContext> {
  const baseUrl = getServerUrl()
  const ogLocale = (process.env.SITE_OG_LOCALE || '').trim() || null
  try {
    const raw = await cachedPublicRead('site-settings', async () => {
      const payload = await getPublicPayload()
      return (await payload.findGlobal({
        slug: 'site-settings',
        depth: 1,
        ...PUBLIC_READ,
      })) as AnyDoc
    })
    return {
      site: resolveSiteSeoSettings(raw as Partial<Record<keyof SiteSeoSettings, unknown>>),
      rawSite: raw,
      baseUrl,
      ogLocale,
    }
  } catch (error) {
    console.error('[public] site-settings unavailable; using defaults.', error)
    return {
      site: resolveSiteSeoSettings(null),
      rawSite: null,
      baseUrl,
      ogLocale,
    }
  }
}

/** Request-memoized site context (metadata, layout and page share one read). */
export const getSiteContext = cache(loadSiteContext)

export type FindArticlesOptions = {
  where?: Record<string, unknown>
  limit?: number
  page?: number
  sort?: string
  depth?: number
  /** Load only these fields, for lists that rank articles without showing them. */
  select?: Record<string, true>
  /** Exclude a specific article id (e.g. current article or main story). */
  excludeIds?: Array<string | number>
}

type PublishedArticles = {
  docs: AnyDoc[]
  totalDocs: number
  totalPages: number
  page: number
}

/**
 * Published-only article list. Adds the published constraint explicitly as
 * defense in depth on top of the collection access rule. List documents carry
 * no article body: `content` keeps only the inline video block, if any, that
 * the cards need for their video badge.
 */
export async function findPublishedArticles(
  options: FindArticlesOptions = {},
): Promise<PublishedArticles> {
  try {
    return await cachedPublicRead(`articles:${JSON.stringify(options)}`, () =>
      queryPublishedArticles(options),
    )
  } catch (error) {
    console.error('[public] articles query failed.', error)
    return { docs: [], totalDocs: 0, totalPages: 0, page: options.page ?? 1 }
  }
}

async function queryPublishedArticles(options: FindArticlesOptions): Promise<PublishedArticles> {
  const { where, limit = 10, page = 1, sort = '-publishedAt', depth = 2, select, excludeIds } = options
  const clauses: Record<string, unknown>[] = [
    { _status: { equals: 'published' } },
    { publishedAt: { less_than_equal: new Date().toISOString() } },
  ]
  if (where && Object.keys(where).length > 0) clauses.push(where)
  if (excludeIds && excludeIds.length > 0) {
    clauses.push({ id: { not_in: excludeIds } })
  }
  const payload = await getPublicPayload()
  const result = await payload.find({
    collection: 'articles',
    where: { and: clauses } as never,
    limit,
    page,
    sort,
    depth,
    ...(select ? { select } : {}),
    ...PUBLIC_READ,
  })
  return {
    docs: (result.docs as unknown as AnyDoc[]).map((doc) => ({
      ...doc,
      content: findInlineVideoBlock(doc.content),
      readingMinutes: calculateReadingTime(doc.content),
    })),
    totalDocs: result.totalDocs,
    totalPages: Math.max(1, result.totalPages || 0),
    page: result.page || page,
  }
}

/**
 * Load one published article by numeric id. Returns null for missing,
 * draft/unpublished, or malformed ids (never reveals draft existence).
 */
export async function findPublishedArticleById(id: string | number): Promise<AnyDoc | null> {
  try {
    const doc = await cachedPublicRead(`article:${id}`, async () => {
      const payload = await getPublicPayload()
      return (await payload.findByID({
        collection: 'articles',
        id,
        depth: 2,
        draft: false,
        disableErrors: true,
        ...PUBLIC_READ,
      })) as AnyDoc | null
    })
    if (!doc || doc._status !== 'published') return null
    const published = doc.publishedAt ? new Date(doc.publishedAt) : null
    if (published && published.getTime() > Date.now()) return null
    return doc
  } catch {
    return null
  }
}

/** Load all categories (small list) for path resolution and breadcrumbs. */
async function loadAllCategories(): Promise<CategoryNode[]> {
  try {
    return await cachedPublicRead('categories', async () => {
      const payload = await getPublicPayload()
      const result = await payload.find({
        collection: 'categories',
        limit: 1000,
        pagination: false,
        depth: 0,
        sort: 'createdAt',
        ...PUBLIC_READ,
      })
      return result.docs as unknown as CategoryNode[]
    })
  } catch (error) {
    console.error('[public] categories query failed.', error)
    return []
  }
}

/** Request-memoized category list for path resolution and breadcrumbs. */
export const getAllCategories = cache(loadAllCategories)

export async function findCategoryBySlugPath(
  segments: string[],
): Promise<{ category: AnyDoc; all: CategoryNode[] } | null> {
  if (segments.length === 0) return null
  const all = await getAllCategories()
  const target = segments.join('/')
  for (const node of all) {
    const path = getCategorySlugPath(node, all)
    if (path.length === segments.length && path.join('/') === target) {
      return { category: node as unknown as AnyDoc, all }
    }
  }
  return null
}

export type TagLookup = {
  tag: AnyDoc
  publishedCount: number
  flags: FeatureFlags
  tagPagesEnabled: boolean
}

export async function findTagHubBySlug(slug: string): Promise<TagLookup | null> {
  if (!slug || slug.length > 100) return null
  const flags = await getFeatureFlags()
  if (!flags.tags || !flags.tagPages) return null
  try {
    const payload = await getPublicPayload()
    const found = await payload.find({
      collection: 'tags',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      pagination: false,
      ...PUBLIC_READ,
    })
    const tag = found.docs[0] as unknown as AnyDoc | undefined
    if (!tag) return null
    const count = await payload.count({
      collection: 'articles',
      where: {
        and: [
          { _status: { equals: 'published' } },
          { publishedAt: { less_than_equal: new Date().toISOString() } },
          { tags: { in: [tag.id] } },
        ],
      },
      ...PUBLIC_READ,
    })
    return { tag, publishedCount: count.totalDocs, flags, tagPagesEnabled: true }
  } catch (error) {
    console.error('[public] tag lookup failed.', error)
    return null
  }
}

/** Published static page by exact slug. Drafts/pending changes never leak. */
export async function findPublishedPageBySlug(slug: string): Promise<AnyDoc | null> {
  if (!slug) return null
  try {
    const payload = await getPublicPayload()
    const result = await payload.find({
      collection: 'pages',
      where: {
        and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }],
      },
      limit: 1,
      depth: 2,
      pagination: false,
      ...PUBLIC_READ,
    })
    const doc = result.docs[0] as unknown as AnyDoc | undefined
    return doc && doc._status === 'published' ? doc : null
  } catch (error) {
    console.error('[public] page lookup failed.', error)
    return null
  }
}

/** Titles and slugs of all published pages, oldest first, for the site footer. */
export async function listPublishedPages(): Promise<
  Array<{ id: string | number; title?: unknown; slug?: unknown }>
> {
  try {
    return await cachedPublicRead('pages:links', async () => {
      const payload = await getPublicPayload()
      const result = await payload.find({
        collection: 'pages',
        where: { _status: { equals: 'published' } },
        select: { title: true, slug: true },
        limit: 100,
        pagination: false,
        depth: 0,
        sort: 'createdAt',
        ...PUBLIC_READ,
      })
      return result.docs
    })
  } catch (error) {
    console.error('[public] page list failed.', error)
    return []
  }
}

/** Public read of a global (header, footer, homepage, forms). Null on failure. */
export async function findGlobalDoc(
  slug: 'homepage' | 'header' | 'footer' | 'breaking-news' | 'news-brief',
  depth = 2,
): Promise<AnyDoc | null> {
  try {
    return await cachedPublicRead(`global:${slug}:${depth}`, async () => {
      const payload = await getPublicPayload()
      const doc = await payload.findGlobal({ slug, depth, ...PUBLIC_READ })
      return (doc as AnyDoc) ?? null
    })
  } catch (error) {
    console.error(`[public] global ${slug} unavailable.`, error)
    return null
  }
}

/** Public form definition (forms are public read) with its fields blocks. */
export async function findPublicFormById(id: string | number): Promise<AnyDoc | null> {
  try {
    const payload = await getPublicPayload()
    const doc = (await payload.findByID({
      collection: 'forms',
      id,
      depth: 0,
      disableErrors: true,
      ...PUBLIC_READ,
    })) as AnyDoc | null
    return doc ?? null
  } catch {
    return null
  }
}

export function relationDoc(value: unknown): AnyDoc | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as AnyDoc
  return typeof record.id === 'string' || typeof record.id === 'number' ? record : null
}

export function relationId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  const record = relationDoc(value)
  return record ? (record.id as string | number) : null
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
