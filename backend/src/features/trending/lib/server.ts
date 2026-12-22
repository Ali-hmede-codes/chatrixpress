/**
 * Server data loader for the editorial trending list (docs/22 section 2.2).
 * Shared by the /trending page and the sitemap provider. Editorial flags and
 * dates only — never view/like/traffic data.
 */

import {
  findGlobalDoc,
  findPublishedArticles,
  relationId,
  type AnyDoc,
} from '../../../lib/public'
import { selectTrendingPage } from './trending'

function uniquePinnedIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  const out: Array<string | number> = []
  const seen = new Set<string>()
  for (const value of values) {
    const id = relationId(value)
    if (id === null) continue
    const key = String(id)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(id)
  }
  return out
}

/**
 * Pinned homepage stories (published, order preserved) followed by active
 * flagged articles, de-duplicated. Pinned items do not need `trending: true`.
 */
export async function getTrendingItems(now: Date = new Date()): Promise<AnyDoc[]> {
  const homepage = await findGlobalDoc('homepage', 0)
  const pinnedIds = uniquePinnedIds(homepage?.trendingStories)

  let pinned: AnyDoc[] = []
  if (pinnedIds.length > 0) {
    const found = await findPublishedArticles({
      where: { id: { in: pinnedIds } },
      limit: pinnedIds.length,
      depth: 2,
    })
    const byId = new Map<string, AnyDoc>()
    for (const doc of found.docs) byId.set(String(doc.id), doc)
    pinned = pinnedIds
      .map((id) => byId.get(String(id)))
      .filter((doc): doc is AnyDoc => Boolean(doc))
  }

  const activeRes = await findPublishedArticles({
    where: { trending: { equals: true } },
    limit: 100,
    sort: '-trendingUntil',
    depth: 2,
  })

  return selectTrendingPage<AnyDoc & { id: string | number }>({
    pinned,
    activeCandidates: activeRes.docs,
    now,
  })
}
