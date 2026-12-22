import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  trailingSlash: false,
  images: {
    formats: ['image/webp'],
    minimumCacheTTL: 2592000,
    qualities: [75],
  },
  typescript: {
    ignoreBuildErrors: false,
  },
}

export default withPayload(nextConfig)
