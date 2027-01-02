import { createHash } from 'node:crypto'

import { getSiteContext } from '@/lib/public'
import { faviconVersion, isSiteIconFile, SITE_ICON_PATHS } from '@/lib/site-icons'
import { defaultIcon, iconContentType, uploadedIcon } from '@/lib/site-icons.server'

export const dynamic = 'force-dynamic'

const SHORT_CACHE = 'public, max-age=3600, s-maxage=300'
const LONG_CACHE = 'public, max-age=2592000, immutable'
const NO_STORE = 'no-store'

/**
 * Serves `/favicon.ico` and the other fixed icon paths (rewritten here in
 * next.config.ts) from the icon chosen in Site Settings, or the default set.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const { file } = await params
  if (!isSiteIconFile(file)) return new Response('Not found\n', { status: 404 })

  const { rawSite } = await getSiteContext()
  // A temporary failure must not make Google or a browser keep the wrong icon.
  if (!rawSite) return new Response('', { status: 503, headers: { 'Cache-Control': NO_STORE } })

  const favicon = rawSite.favicon as { filename?: unknown } | null | undefined
  const filename = typeof favicon?.filename === 'string' ? favicon.filename : ''
  const version = faviconVersion(favicon)
  let body: Buffer | null = null
  let cacheControl = SHORT_CACHE

  if (filename) {
    try {
      body = await uploadedIcon(filename, version, file)
      if (!body) {
        // An uploaded PNG has no SVG form; old links still get the new icon.
        return new Response(null, {
          status: 307,
          headers: { Location: SITE_ICON_PATHS.png192, 'Cache-Control': SHORT_CACHE },
        })
      }
      const requested = new URL(request.url).searchParams.get('v')
      if (requested && requested === version) cacheControl = LONG_CACHE
    } catch (error) {
      console.error('[site-icon] uploaded icon is unreadable; using the default.', error)
      cacheControl = NO_STORE
    }
  }
  body ??= await defaultIcon(file)

  const etag = `"${createHash('sha1').update(body).digest('hex')}"`
  const headers = {
    'Cache-Control': cacheControl,
    'Content-Type': iconContentType(file),
    'X-Content-Type-Options': 'nosniff',
    ETag: etag,
  }
  if (request.headers.get('if-none-match')?.includes(etag)) {
    return new Response(null, { status: 304, headers })
  }
  return new Response(new Uint8Array(body), { headers })
}
