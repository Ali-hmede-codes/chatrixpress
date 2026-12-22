export const RELATED_LIMIT = 3

type RankableArticle = Record<string, any> & { id?: string | number }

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

function timestamp(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value).getTime()
    return Number.isNaN(parsed) ? 0 : parsed
  }
  return 0
}

/**
 * Rank related candidates automatically: shared topical tags weigh most,
 * same-category comes next, and newest breaks ties. No manual editor choice.
 */
export function pickRelatedArticles<T extends RankableArticle>(
  article: RankableArticle,
  candidates: T[],
  limit: number = RELATED_LIMIT,
): T[] {
  const selfId = relationId(article)
  const categoryId = relationId(article.category)
  const currentTags = new Set(relationIds(article.tags).map(String))
  const max = Math.max(0, Math.trunc(limit))
  const seen = new Set<string>([selfId === null ? '' : String(selfId)])
  const ranked: Array<{ doc: T; score: number; publishedAt: number }> = []

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue
    const id = relationId(candidate)
    if (id === null) continue
    const key = String(id)
    if (seen.has(key)) continue
    seen.add(key)
    if (candidate._status !== undefined && candidate._status !== 'published') continue

    let score = 0
    if (categoryId !== null && String(relationId(candidate.category)) === String(categoryId)) {
      score += 1
    }
    for (const tagId of relationIds(candidate.tags)) {
      if (currentTags.has(String(tagId))) score += 2
    }
    ranked.push({ doc: candidate, score, publishedAt: timestamp(candidate.publishedAt) })
  }

  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      b.publishedAt - a.publishedAt ||
      String(relationId(b.doc)).localeCompare(String(relationId(a.doc))),
  )
  return ranked.slice(0, max).map((entry) => entry.doc)
}
