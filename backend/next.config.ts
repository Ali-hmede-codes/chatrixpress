import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

import { siteIconRewrites } from './src/lib/site-icons'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  trailingSlash: false,
  // No floating Next.js badge while developing; errors still open their overlay.
  devIndicators: false,
  images: {
    formats: ['image/webp'],
    minimumCacheTTL: 2592000,
    qualities: [75],
  },
  // /favicon.ico and the other icon paths follow the icon chosen in the admin.
  rewrites: async () => ({
    beforeFiles: siteIconRewrites,
    afterFiles: [],
    fallback: [],
  }),
  typescript: {
    ignoreBuildErrors: false,
  },
}

const config: NextConfig = withPayload(nextConfig)
const payloadHeaders = config.headers

// Payload asks every page for the visitor's color scheme with `Critical-CH`,
// which makes Chrome drop the first response and request the page again. Only
// the admin panel uses that hint, so public pages must not pay for it.
config.headers = async () =>
  ((await payloadHeaders?.()) ?? []).map((rule) =>
    rule.source === '/:path*' && rule.headers.some((header) => header.key === 'Critical-CH')
      ? { ...rule, source: '/admin/:path*' }
      : rule,
  )

export default config
