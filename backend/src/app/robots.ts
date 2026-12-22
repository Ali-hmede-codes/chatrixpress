import type { MetadataRoute } from 'next'

import { getServerUrl } from '@/lib/urls'

// robots.txt is built from NEXT_PUBLIC_SERVER_URL; changing the domain
// requires a rebuild (docs/07 section 3). It lives at the app root (not inside
// the public route group) so Next generates /robots.txt for this app.
export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  const base = getServerUrl()
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/api/media/file/', '/api/videos/file/'],
        disallow: ['/admin', '/api/', '/search', '/next/'],
      },
    ],
    sitemap: [`${base}/sitemap.xml`, `${base}/news-sitemap.xml`],
  }
}
