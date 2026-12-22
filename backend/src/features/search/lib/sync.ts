/**
 * Search plugin `beforeSync` builder (docs/08 section 4). Runs inside
 * `@payloadcms/plugin-search` after an article is published/updated/deleted
 * (delete is handled by the plugin itself). It never indexes drafts: the
 * plugin's `syncDrafts: false` + `deleteDrafts: true` already guard that; this
 * function only rebuilds normalized fields from a live article.
 *
 * Verified against @payloadcms/plugin-search 3.97.0:
 * - `beforeSync` is awaited (async supported) and receives
 *   `{ collectionSlug, originalDoc, payload, req, searchDoc }`;
 * - `defaultPriorities` functions receive the article doc itself (`(doc) => number`).
 */

import type { Payload } from 'payload'

import { normalizeArabic } from '../../../lib/arabic'
import { lexicalToPlainText } from '../../../lib/lexical'
import { buildTagsNorm } from './resync'
import { priorityForArticle } from './search'

type AnyRecord = Record<string, unknown>

export type SearchDocToSync = {
  doc: { relationTo: string; value: string }
  title: string
  [key: string]: unknown
}

export type SearchBeforeSyncArgs = {
  collectionSlug: string
  originalDoc: AnyRecord
  payload: Payload
  req: unknown
  searchDoc: SearchDocToSync
}

function isRecord(value: unknown): value is AnyRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function idOf(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (isRecord(value)) {
    if (typeof value.id === 'string' || typeof value.id === 'number') return value.id
    if (typeof value.value === 'string' || typeof value.value === 'number') return value.value
  }
  return null
}

export type TagSearchInfo = { title?: string; aliases?: string[] }

/**
 * Resolve an article's `tags` relationship to tag docs (IDs, populated docs, or
 * a mix) preserving the article's tag order. Uses title + aliases only —
 * never raw IDs or slugs.
 */
export async function resolveTagsForSearch(
  payload: Payload,
  rawTags: unknown,
): Promise<TagSearchInfo[]> {
  const list = Array.isArray(rawTags) ? rawTags : rawTags ? [rawTags] : []
  if (list.length === 0) return []

  const missingIds: Array<string | number> = []
  for (const entry of list) {
    const id = idOf(entry)
    if (id === null) continue
    const populated =
      isRecord(entry) && (typeof entry.title === 'string' || Array.isArray(entry.aliases))
    if (!populated && !missingIds.some((existing) => String(existing) === String(id))) {
      missingIds.push(id)
    }
  }

  const byId = new Map<string, TagSearchInfo>()
  if (missingIds.length > 0) {
    const found = await payload.find({
      collection: 'tags',
      where: { id: { in: missingIds } },
      limit: missingIds.length,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    for (const tag of found.docs as unknown as AnyRecord[]) {
      const id = idOf(tag)
      if (id === null) continue
      byId.set(String(id), {
        title: typeof tag.title === 'string' ? tag.title : undefined,
        aliases: Array.isArray(tag.aliases)
          ? tag.aliases.filter((alias): alias is string => typeof alias === 'string')
          : [],
      })
    }
  }

  const out: TagSearchInfo[] = []
  for (const entry of list) {
    if (isRecord(entry) && (typeof entry.title === 'string' || Array.isArray(entry.aliases))) {
      out.push({
        title: typeof entry.title === 'string' ? entry.title : undefined,
        aliases: Array.isArray(entry.aliases)
          ? entry.aliases.filter((alias): alias is string => typeof alias === 'string')
          : [],
      })
      continue
    }
    const id = idOf(entry)
    if (id === null) continue
    const found = byId.get(String(id))
    if (found) out.push(found)
  }
  return out
}

export async function resolveCategoryTitleForSearch(
  payload: Payload,
  rawCategory: unknown,
): Promise<string | null> {
  if (isRecord(rawCategory) && typeof rawCategory.title === 'string' && rawCategory.title.trim()) {
    return rawCategory.title.trim()
  }
  const id = idOf(rawCategory)
  if (id === null) return null
  try {
    const category = (await payload.findByID({
      collection: 'categories',
      id,
      depth: 0,
      overrideAccess: true,
      disableErrors: true,
    })) as AnyRecord | null
    if (category && typeof category.title === 'string' && category.title.trim()) {
      return category.title.trim()
    }
  } catch {
    // Category missing: leave null; article still searchable by its own text.
  }
  return null
}

function toIsoDateValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(String(value))
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

/**
 * Rebuild the search document from the live article: normalized title,
 * excerpt, body plain text (capped 20,000 chars before normalization), and tag
 * vocabulary (titles + aliases). `rank` mirrors editorial priority on every
 * sync so query ordering stays correct after featured/trending changes (the
 * plugin keeps its own `priority` field sticky on update; `rank` is rebuilt).
 */
export async function buildSearchDocForArticle(args: {
  originalDoc: AnyRecord
  searchDoc: SearchDocToSync
  payload: Payload
}): Promise<SearchDocToSync> {
  const { originalDoc: doc, searchDoc, payload } = args
  const title = typeof doc.title === 'string' ? doc.title : ''
  const excerpt = typeof doc.excerpt === 'string' ? doc.excerpt : ''
  const body = lexicalToPlainText(doc.content)
  const tags = await resolveTagsForSearch(payload, doc.tags)
  const categoryTitle = await resolveCategoryTitleForSearch(payload, doc.category)
  const rank = priorityForArticle(doc as { featured?: unknown; trending?: unknown })

  return {
    ...searchDoc,
    title: title || searchDoc.title,
    excerpt,
    titleNorm: normalizeArabic(title),
    excerptNorm: normalizeArabic(excerpt),
    contentNorm: normalizeArabic(body),
    tagsNorm: buildTagsNorm(tags),
    publishedAt: toIsoDateValue(doc.publishedAt),
    categoryTitle,
    rank,
    priority: rank,
  }
}

/** Adapter matching the plugin's `beforeSync` option signature. */
export async function searchBeforeSync(args: SearchBeforeSyncArgs): Promise<SearchDocToSync> {
  return buildSearchDocForArticle({
    originalDoc: args.originalDoc ?? {},
    searchDoc: args.searchDoc,
    payload: args.payload,
  })
}
