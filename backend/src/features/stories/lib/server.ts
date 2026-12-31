import type { Where } from 'payload'
import { cache } from 'react'

import { resolveMediaForDisplay } from '../../../components/MediaImage'
import { findStaffBylines } from '../../../lib/authors'
import { formatListTime, resolveTimeZone } from '../../../lib/format'
import { getPublicPayload, PUBLIC_READ, relationId, type AnyDoc } from '../../../lib/public'
import { cachedPublicRead } from '../../../lib/public-cache'
import { isOnHomepage, STORIES_HOME_LIMIT, STORIES_PAGE_SIZE } from './story'
import { toStoryView, type StoryView } from './view'

type StoriesResult = { docs: AnyDoc[]; totalPages: number }

/** Newest first. Collection access already leaves hidden stories out. */
async function queryStories(options: {
  where?: Where
  limit: number
  page?: number
}): Promise<StoriesResult> {
  const payload = await getPublicPayload()
  const result = await payload.find({
    collection: 'stories' as 'pages',
    sort: '-publishedAt',
    depth: 1,
    ...options,
    ...PUBLIC_READ,
  })
  return { docs: result.docs as unknown as AnyDoc[], totalPages: result.totalPages }
}

async function toViews(docs: AnyDoc[], now: Date): Promise<StoryView[]> {
  const ids = docs.map((doc) => relationId(doc.author)).filter((id) => id !== null)
  const bylines = await findStaffBylines(ids)
  const timeZone = resolveTimeZone()
  return docs.flatMap((doc) => {
    const byline = bylines.get(String(relationId(doc.author)))
    const view = toStoryView(doc, {
      time: formatListTime(doc.publishedAt, { timeZone, now }),
      author: byline
        ? {
            name: byline.name,
            href: byline.href,
            avatar: resolveMediaForDisplay(byline.avatar, 'thumbnail', ''),
          }
        : null,
    })
    return view ? [view] : []
  })
}

/** Stories still inside their homepage time. An error hides the row, not the page. */
export async function getHomeStories(now: Date): Promise<StoryView[]> {
  try {
    const { docs } = await cachedPublicRead('stories:home', () =>
      queryStories({
        where: {
          or: [
            { homeDuration: { equals: 'always' } },
            { homeUntil: { greater_than: new Date().toISOString() } },
          ],
        },
        limit: STORIES_HOME_LIMIT,
      }),
    )
    return await toViews(
      docs.filter((doc) => isOnHomepage(doc, now)),
      now,
    )
  } catch (error) {
    console.error('[stories] homepage stories unavailable.', error)
    return []
  }
}

/** One page of every story shown on the site. Shared by the page and its metadata. */
export const getStoriesPage = cache(
  async (page: number): Promise<{ stories: StoryView[]; totalPages: number }> => {
    const { docs, totalPages } = await cachedPublicRead(`stories:page:${page}`, () =>
      queryStories({ limit: STORIES_PAGE_SIZE, page }),
    )
    return { stories: await toViews(docs, new Date()), totalPages }
  },
)
