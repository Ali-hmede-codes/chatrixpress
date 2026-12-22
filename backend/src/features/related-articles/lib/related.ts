import { findPublishedArticles, type AnyDoc } from '../../../lib/public'
import { pickRelatedArticles, RELATED_LIMIT } from './rank'

export { pickRelatedArticles, RELATED_LIMIT }

function relationId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
    if (typeof record.value === 'string' || typeof record.value === 'number') return record.value
  }
  return null
}

function relationIds(value: unknown): Array<string | number> {
  const list = Array.isArray(value) ? value : value ? [value] : []
  const out: Array<string | number> = []
  for (const entry of list) {
    const id = relationId(entry)
    if (id !== null) out.push(id)
  }
  return out
}

/**
 * Build the related list from published articles only. Candidates come from
 * the article's category and tags; latest site articles fill any remaining
 * slots so the section is useful on a sparse site.
 */
export async function getRelatedArticles(
  article: AnyDoc,
  limit: number = RELATED_LIMIT,
): Promise<AnyDoc[]> {
  const selfId = relationId(article)
  if (selfId === null || limit <= 0) return []
  const categoryId = relationId(article.category)
  const tagIds: Array<string | number> = []
  const seenTagIds = new Set<string>()
  for (const id of relationIds(article.tags)) {
    const key = String(id)
    if (seenTagIds.has(key)) continue
    seenTagIds.add(key)
    tagIds.push(id)
  }

  const queries: Array<Promise<{ docs: AnyDoc[] }>> = []
  if (tagIds.length > 0) {
    queries.push(
      findPublishedArticles({
        where: { tags: { in: tagIds } },
        limit: 12,
        excludeIds: [selfId],
        depth: 2,
      }),
    )
  }
  if (categoryId !== null) {
    queries.push(
      findPublishedArticles({
        where: { category: { equals: categoryId } },
        limit: 12,
        excludeIds: [selfId],
        depth: 2,
      }),
    )
  }

  const results = await Promise.all(queries)
  const candidates = results.flatMap((result) => result.docs)
  let related = pickRelatedArticles(article, candidates, limit)
  if (related.length < limit) {
    const remaining = limit - related.length
    const latest = await findPublishedArticles({
      limit: remaining,
      excludeIds: [selfId, ...related.map((doc) => doc.id)],
      depth: 2,
    })
    related = pickRelatedArticles(article, [...related, ...latest.docs], limit)
  }
  return related.slice(0, limit)
}
