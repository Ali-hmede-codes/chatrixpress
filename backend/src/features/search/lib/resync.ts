import { normalizeArabic } from '../../../lib/arabic'

type AnyRecord = Record<string, unknown>

type AnyPayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[]; totalDocs: number }>
  update: (args: AnyRecord) => Promise<unknown>
}

function relationId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const record = value as AnyRecord
    if (typeof record.value === 'string' || typeof record.value === 'number') return record.value
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
  }
  return null
}

export function buildTagsNorm(tags: Array<{ title?: unknown; aliases?: unknown }>): string {
  const parts: string[] = []
  for (const tag of tags) {
    if (typeof tag.title === 'string' && tag.title.trim()) parts.push(tag.title)
    if (Array.isArray(tag.aliases)) {
      for (const alias of tag.aliases) {
        if (typeof alias === 'string' && alias.trim()) parts.push(alias)
      }
    }
  }
  return normalizeArabic(parts.join(' '))
}

/**
 * Rebuild `tagsNorm` on search docs for every article referencing a tag after
 * the tag title/aliases changed (docs/20 section 2.3, SRCH-16..18).
 * The search plugin syncs per article, so a tag edit alone does not refresh
 * article search records. Failures are logged; admin full reindex is the fallback.
 */
export async function resyncSearchForTag(
  payload: unknown,
  tagId: string | number,
): Promise<{ ok: boolean; updated: number }> {
  const p = payload as AnyPayload
  let updated = 0
  try {
    const articles = await p.find({
      collection: 'articles',
      where: { tags: { in: [tagId] } },
      limit: 1000,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })

    for (const article of articles.docs) {
      // Drafts are never indexed (`syncDrafts: false`).
      if (article._status !== 'published') continue
      const tagRefs = Array.isArray(article.tags) ? article.tags : []
      const tagIds = tagRefs.map(relationId).filter((id): id is string | number => id !== null)
      if (tagIds.length === 0) continue

      const tagsResult = await p.find({
        collection: 'tags',
        where: { id: { in: tagIds } },
        limit: 50,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
      // Preserve the article's tag order (tags query order is unspecified).
      const byId = new Map(tagsResult.docs.map((tag) => [String(tag.id), tag]))
      const orderedTags = tagIds
        .map((id) => byId.get(String(id)))
        .filter((tag): tag is AnyRecord => Boolean(tag))
      const tagsNorm = buildTagsNorm(orderedTags)

      const searchDocs = await p.find({
        collection: 'search',
        // The `doc` field is polymorphic; the Postgres adapter only supports
        // querying it with a `{ relationTo, value }` object.
        where: { doc: { equals: { relationTo: 'articles', value: article.id } } },
        limit: 20,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
      for (const searchDoc of searchDocs.docs) {
        const docRef = relationId(searchDoc.doc)
        if (docRef !== null && String(docRef) !== String(article.id)) continue
        await p.update({
          collection: 'search',
          id: searchDoc.id,
          data: { tagsNorm },
          overrideAccess: true,
          depth: 0,
        })
        updated += 1
      }
    }
    return { ok: true, updated }
  } catch (error) {
    console.error('[search] resyncSearchForTag failed; run admin reindex.', error)
    return { ok: false, updated }
  }
}
