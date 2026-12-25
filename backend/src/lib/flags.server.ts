import { cache } from 'react'
import config from '@payload-config'
import { getPayload } from 'payload'

import { cachedPublicRead } from './public-cache'
import { resolveFeatureFlags, type FeatureFlags } from './flags'

async function loadFlags(): Promise<FeatureFlags> {
  try {
    const doc = await cachedPublicRead('feature-flags', async () => {
      const payload = await getPayload({ config })
      return payload.findGlobal({
        slug: 'feature-flags',
        overrideAccess: false,
        depth: 0,
      })
    })
    return resolveFeatureFlags(doc)
  } catch (error) {
    console.error('[flags] Failed to read feature-flags global; using defaults.', error)
    return resolveFeatureFlags(null)
  }
}

/** Request-memoized feature flags reader for server components and route handlers. */
export const getFeatureFlags = cache(loadFlags)
