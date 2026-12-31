import { cache } from 'react'

import { cachedPublicRead } from '../../../lib/public-cache'
import { findGlobalDoc, getPublicPayload, PUBLIC_READ, type AnyDoc } from '../../../lib/public'
import { readBriefItems, readBriefSettings, type BriefItem, type BriefSettings } from './brief'

export type PublicBrief = {
  settings: Pick<BriefSettings, 'position' | 'afterCategory'>
  createdAt: string
  items: BriefItem[]
}

/** The newest brief with its place on the homepage; null when off or before the first one. */
export const getPublicBrief = cache(async (): Promise<PublicBrief | null> => {
  const settings = readBriefSettings(await findGlobalDoc('news-brief', 0))
  if (!settings.enabled) return null
  try {
    const brief = await cachedPublicRead('news-brief:current', async () => {
      const payload = await getPublicPayload()
      const result = await payload.find({
        collection: 'news-briefs' as 'pages',
        where: { count: { greater_than: 0 } },
        sort: '-createdAt',
        limit: 1,
        pagination: false,
        depth: 0,
        ...PUBLIC_READ,
      })
      return (result.docs[0] as unknown as AnyDoc | undefined) ?? null
    })
    const items = readBriefItems(brief?.items)
    return brief && items.length > 0
      ? { settings, createdAt: String(brief.createdAt), items }
      : null
  } catch (error) {
    console.error('[news-brief] current brief unavailable.', error)
    return null
  }
})
