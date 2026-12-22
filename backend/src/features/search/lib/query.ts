/**
 * Server-side article search over the plugin's normalized `search` collection
 * (docs/08 section 5). Public reads use `overrideAccess: false, user: null`.
 * Display is defense-in-depth: article ids from the search hits are re-fetched
 * through the public `articles` access rules so stale search rows for deleted
 * or unpublished articles are never shown.
 */

import { PUBLIC_READ, getPublicPayload, type AnyDoc } from '../../../lib/public'
import { buildSearchWhere, searchDocArticleId, SEARCH_PAGE_SIZE } from './search'

export type SearchOutcome =
  | {
      ok: true
      articles: AnyDoc[]
      totalDocs: number
      totalPages: number
      page: number
    }
  | { ok: false }

export async function runArticleSearch(
  tokens: readonly string[],
  page: number,
): Promise<SearchOutcome> {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.trunc(page) : 1
  const where = buildSearchWhere(tokens)
  if (!where) {
    return { ok: true, articles: [], totalDocs: 0, totalPages: 0, page: 1 }
  }

  try {
    const payload = await getPublicPayload()
    const result = await payload.find({
      collection: 'search',
      where: where as never,
      sort: ['-priority', '-publishedAt'],
      limit: SEARCH_PAGE_SIZE,
      page: safePage,
      depth: 0,
      ...PUBLIC_READ,
    })

    const searchDocs = result.docs as unknown as AnyDoc[]
    const totalDocs = result.totalDocs
    const totalPages = result.totalPages || 0
    const currentPage = result.page || safePage

    const ids: Array<string | number> = []
    const seen = new Set<string>()
    for (const doc of searchDocs) {
      const id = searchDocArticleId(doc.doc)
      if (id === null) continue
      const key = String(id)
      if (seen.has(key)) continue
      seen.add(key)
      ids.push(id)
    }

    if (ids.length === 0) {
      return { ok: true, articles: [], totalDocs, totalPages, page: currentPage }
    }

    const now = new Date().toISOString()
    const articlesRes = await payload.find({
      collection: 'articles',
      where: {
        and: [
          { id: { in: ids } },
          { _status: { equals: 'published' } },
          { publishedAt: { less_than_equal: now } },
        ],
      } as never,
      limit: SEARCH_PAGE_SIZE,
      depth: 2,
      pagination: false,
      ...PUBLIC_READ,
    })

    const byId = new Map<string, AnyDoc>()
    for (const article of articlesRes.docs as unknown as AnyDoc[]) {
      byId.set(String(article.id), article)
    }
    const articles: AnyDoc[] = []
    for (const id of ids) {
      const article = byId.get(String(id))
      if (article) articles.push(article)
    }

    return { ok: true, articles, totalDocs, totalPages, page: currentPage }
  } catch (error) {
    console.error('[search] article search query failed.', error)
    return { ok: false }
  }
}
