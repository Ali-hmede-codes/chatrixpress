import { cache } from 'react'
import config from '@payload-config'
import { getPayload } from 'payload'

import { resolveDesignSettings, type DesignSettings } from '../design/presets'

async function loadDesignSettings(): Promise<DesignSettings> {
  try {
    const payload = await getPayload({ config })
    const doc = await payload.findGlobal({
      slug: 'design-settings',
      overrideAccess: false,
      depth: 0,
    })
    return resolveDesignSettings(doc as Partial<Record<keyof DesignSettings, unknown>>)
  } catch (error) {
    console.error('[design] Failed to read design-settings global; using defaults.', error)
    return resolveDesignSettings(null)
  }
}

/** Request-memoized design settings reader for server components. */
export const getDesignSettings = cache(loadDesignSettings)
