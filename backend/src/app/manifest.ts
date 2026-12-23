import type { MetadataRoute } from 'next'

import { buildDesignCssVariables } from '@/design/presets'
import { getDesignSettings } from '@/lib/design.server'
import { getSiteContext } from '@/lib/public'
import { resolveManifestIcons } from '@/lib/site-icons'

// Read the editable site name and design tokens per request instead of baking
// the build-time fallback into the installed app's name and theme colour.
export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [ctx, design] = await Promise.all([getSiteContext(), getDesignSettings()])
  const tokens = buildDesignCssVariables(design)

  return {
    name: ctx.site.siteName,
    short_name: ctx.site.siteName,
    description: ctx.site.siteDescription,
    lang: 'ar',
    dir: 'rtl',
    start_url: '/',
    display: 'standalone',
    background_color: tokens['--color-bg'],
    theme_color: tokens['--color-bg'],
    icons: resolveManifestIcons(ctx.rawSite?.favicon),
  }
}
