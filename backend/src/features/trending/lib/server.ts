/**
 * Server data loader for trending (docs/22 section 2.2, ADR-0034). Shared by
 * the homepage section, the /trending page and the sitemap provider. Editorial
 * choices, dates and topics only — never view/like/traffic data.
 */

import {
  findGlobalDoc,
  findPublishedArticles,
  relationId,
  type AnyDoc,
} from '../../../lib/public'
import { normalizeTrendingMode, selectTrending, type TrendingCandidate } from './trending'

const FLAGGED_LIMIT = 100
const CANDIDATE_LIMIT = 100

/** Only what the ranking reads, so a large pool stays cheap to load. */
const CANDIDATE_FIELDS = {
  _status: true,
  publishedAt: true,
  breaking: true,
  featured: true,
  category: true,
  tags: true,
  trending: true,
  trendingUntil: true,
} as const

/** Published articles in the order of `ids`; missing ones are skipped. */
async function findArticlesInOrder(ids: Array<string | number>): Promise<AnyDoc[]> {
  if (ids.length === 0) return []
  // The query uses sorted ids so a new order alone does not miss the read cache.
  const sorted = [...ids].sort((a, b) => String(a).localeCompare(String(b)))
  const found = await findPublishedArticles({
    where: { id: { in: sorted } },
    limit: sorted.length,
    depth: 2,
  })
  const byId = new Map(found.docs.map((doc) => [String(doc.id), doc]))
  return ids
    .map((id) => byId.get(String(id)))
    .filter((doc): doc is AnyDoc => Boolean(doc))
}

export type TrendingLists = {
  /** Pinned homepage stories, then articles an admin flagged. */
  manual: AnyDoc[]
  /** Ranked by the site; never repeats a manual pick. */
  automatic: AnyDoc[]
}

export async function getTrendingLists(now: Date = new Date()): Promise<TrendingLists> {
  const homepage = await findGlobalDoc('homepage', 0)
  const mode = normalizeTrendingMode(homepage?.trendingMode)
  const pinnedIds: Array<string | number> = (
    Array.isArray(homepage?.trendingStories) ? homepage.trendingStories : []
  )
    .map(relationId)
    .filter((id: string | number | null) => id !== null)

  const [pinned, flagged, candidates] = await Promise.all([
    mode === 'auto' ? [] : findArticlesInOrder(pinnedIds),
    mode === 'auto'
      ? []
      : findPublishedArticles({
          where: { trending: { equals: true } },
          limit: FLAGGED_LIMIT,
          depth: 2,
        }).then((result) => result.docs),
    mode === 'manual'
      ? []
      : findPublishedArticles({
          limit: CANDIDATE_LIMIT,
          depth: 0,
          select: CANDIDATE_FIELDS,
        }).then((result) => result.docs as TrendingCandidate[]),
  ])

  const { manual, automatic } = selectTrending<AnyDoc, TrendingCandidate>({
    mode,
    pinned,
    flagged,
    candidates,
    now,
  })
  return { manual, automatic: await findArticlesInOrder(automatic.map((article) => article.id)) }
}

/** The full /trending list, manual picks first. */
export async function getTrendingItems(now: Date = new Date()): Promise<AnyDoc[]> {
  const { manual, automatic } = await getTrendingLists(now)
  return [...manual, ...automatic]
}
