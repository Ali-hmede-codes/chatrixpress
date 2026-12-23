import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import { adminBrand } from './brand'

export type AdminSiteBrand = {
  name: string
  panel: string
  siteHref: string
  favicon: unknown
}

/**
 * Admin-facing site identity. The owner edits the site name in
 * `site-settings`; admin branding must follow it instead of a hard-coded name.
 * Server-only: called by admin server components and admin metadata.
 */
export async function getAdminSiteBrand(payload?: Payload): Promise<AdminSiteBrand> {
  try {
    const client = payload ?? (await getPayload({ config }))
    const settings = await client.findGlobal({
      slug: 'site-settings',
      depth: 1,
      overrideAccess: false,
      user: null,
    })
    const name =
      typeof settings?.siteName === 'string' && settings.siteName.trim()
        ? settings.siteName.trim()
        : adminBrand.name
    return {
      name,
      panel: adminBrand.panel,
      siteHref: adminBrand.siteHref,
      favicon: settings?.favicon ?? null,
    }
  } catch {
    return {
      name: adminBrand.name,
      panel: adminBrand.panel,
      siteHref: adminBrand.siteHref,
      favicon: null,
    }
  }
}
