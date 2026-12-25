import { cache } from 'react'
import config from '@payload-config'
import { getPayload } from 'payload'

import { cachedPublicRead } from './public-cache'
import { resolveDesignSettings, type DesignSettings } from '../design/presets'

async function loadDesignSettings(): Promise<DesignSettings> {
  try {
    const doc = await cachedPublicRead('design-settings', async () => {
      const payload = await getPayload({ config })
      return payload.findGlobal({
        slug: 'design-settings',
        overrideAccess: false,
        depth: 0,
      })
    })
    return resolveDesignSettings(doc as Partial<Record<keyof DesignSettings, unknown>>)
  } catch (error) {
    console.error('[design] Failed to read design-settings global; using defaults.', error)
    return resolveDesignSettings(null)
  }
}

/** Request-memoized design settings reader for server components. */
export const getDesignSettings = cache(loadDesignSettings)
