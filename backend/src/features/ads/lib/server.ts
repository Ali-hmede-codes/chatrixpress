import { cache } from 'react'

import { cachedPublicRead } from '../../../lib/public-cache'
import { getPublicPayload, PUBLIC_READ, type AnyDoc } from '../../../lib/public'
import { buildAdSlots, type AdSlots } from './slots'

/** Ad settings, read as an anonymous visitor. Null when unavailable. */
export const getAdSettings = cache(async (): Promise<AnyDoc | null> => {
  try {
    return await cachedPublicRead('global:monetization', async () => {
      const payload = await getPublicPayload()
      const doc = await payload.findGlobal({ slug: 'monetization', depth: 0, ...PUBLIC_READ })
      return doc as unknown as AnyDoc
    })
  } catch (error) {
    console.error('[ads] settings unavailable.', error)
    return null
  }
})

async function getCampaigns(): Promise<AnyDoc[]> {
  try {
    return await cachedPublicRead('campaigns', async () => {
      const payload = await getPublicPayload()
      const result = await payload.find({
        collection: 'campaigns',
        depth: 1,
        limit: 200,
        pagination: false,
        sort: 'endAt',
        ...PUBLIC_READ,
      })
      return result.docs as unknown as AnyDoc[]
    })
  } catch (error) {
    console.error('[ads] campaigns unavailable.', error)
    return []
  }
}

/**
 * Ads for every position. `ownOnly` leaves the network out: staff previews must
 * not count as network impressions, and the article panel may not hold its ads.
 */
export async function getAdSlots(options: { ownOnly?: boolean } = {}): Promise<AdSlots> {
  const [settings, campaigns] = await Promise.all([getAdSettings(), getCampaigns()])
  // Never show ads when it is unknown whether they are switched off.
  if (!settings) return {}
  return buildAdSlots(
    options.ownOnly ? { ...settings, network: 'none' } : settings,
    campaigns,
    Date.now(),
  )
}
