import { NextResponse, type NextRequest } from 'next/server'

import { isSiteIconFile } from './lib/site-icons'

/**
 * Public response headers (docs/09 section 2). This proxy never queries the
 * database: it sets caching / X-Robots-Tag headers for public paths and
 * bypasses admin, API, preview and staff sessions. Public HTML is cached at
 * Cloudflare for 300s and purged on publish via hooks (ADR-0002). Admin
 * content routes also redirect verified author sessions to their Articles
 * workspace; collection/global access rules remain the security boundary.
 */

const PUBLIC_HTML_CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=60'
const NO_STORE = 'private, no-store'

const STAFF_COOKIE_PATTERN =
  /(?:^|;\s*)(?:chatrixpress-token|payload-token|__prerender_bypass)=/i

const STAFF_TOKEN_COOKIE = 'chatrixpress-token'
const AUTHOR_ADMIN_PATHS = [
  '/admin/login',
  '/admin/logout',
  '/admin/forgot-password',
  '/admin/reset-password',
  '/admin/account',
  '/admin/collections/articles',
  '/admin/collections/stories',
  '/admin/globals/breaking-news',
]

function base64UrlBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='))
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

/**
 * Verify Payload's signed staff token before redirecting authors away from
 * admin content they should not see. Invalid/expired tokens are left to
 * Payload's own auth handling; API authorization remains the real boundary.
 */
async function authorClaimsFromRequest(request: NextRequest): Promise<Record<string, unknown> | null> {
  const rawToken = request.cookies.get(STAFF_TOKEN_COOKIE)?.value
  if (!rawToken) return null
  const secret = process.env.PAYLOAD_SECRET || 'local-dev-placeholder-secret'
  const parts = rawToken.split('.')
  if (parts.length !== 3) return null
  try {
    // Payload derives its JWT key from the configured secret:
    // sha256(secret).hex.slice(0, 32).
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(secret),
    )
    const derivedSecret = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32)
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(derivedSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    )
    if (!valid) return null
    const claims = JSON.parse(
      new TextDecoder().decode(base64UrlBytes(parts[1])),
    ) as Record<string, unknown>
    if (typeof claims.exp === 'number' && claims.exp * 1000 <= Date.now()) return null
    return claims.role === 'author' && claims.collection === 'users' ? claims : null
  } catch {
    return null
  }
}

function authorAdminPathAllowed(pathname: string, authorId?: unknown): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (AUTHOR_ADMIN_PATHS.some(
    (allowed) => normalized === allowed || normalized.startsWith(`${allowed}/`),
  )) return true
  if (typeof authorId !== 'string' && typeof authorId !== 'number') return false
  const ownProfile = `/admin/collections/users/${encodeURIComponent(String(authorId))}`
  return normalized === ownProfile || normalized.startsWith(`${ownProfile}/`)
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const method = request.method.toUpperCase()

  // Admin: never cached, never indexed.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    // Authors get articles, stories, breaking headlines, and their own profile. The
    // route guard prevents manually typing any other admin section URL; API
    // access remains governed by the collection/global access rules.
    const authorClaims = await authorClaimsFromRequest(request)
    if (authorClaims && !authorAdminPathAllowed(pathname, authorClaims.id)) {
      const target = request.nextUrl.clone()
      target.pathname = '/admin/collections/articles'
      target.search = ''
      return NextResponse.redirect(target, 307)
    }

    const response = NextResponse.next()
    response.headers.set('Cache-Control', NO_STORE)
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    return response
  }

  // API: non-media endpoints are never indexed; media files keep their own
  // long-lived cache headers set by Payload.
  if (pathname.startsWith('/api/')) {
    if (pathname.startsWith('/api/media/file/')) {
      return NextResponse.next()
    }
    const response = NextResponse.next()
    if (pathname !== '/api/health') {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    }
    return response
  }

  // Next internals / preview namespace are managed by Next itself.
  if (pathname.startsWith('/_next/') || pathname.startsWith('/next/')) {
    const response = NextResponse.next()
    if (pathname.startsWith('/next/')) {
      response.headers.set('Cache-Control', NO_STORE)
      response.headers.set('X-Robots-Tag', 'noindex, nofollow')
      if (pathname.startsWith('/next/preview')) {
        // Never leak the preview query secret through the Referer header.
        response.headers.set('Referrer-Policy', 'no-referrer')
      }
    }
    return response
  }

  // Only GET/HEAD public requests are cacheable.
  if (method !== 'GET' && method !== 'HEAD') {
    const response = NextResponse.next()
    response.headers.set('Cache-Control', NO_STORE)
    return response
  }

  // Sitemaps set their own headers: a header set here would win over the route
  // and let the edge keep a temporary 503 for Google. They never vary by visitor.
  if (pathname === '/sitemap.xml' || pathname === '/news-sitemap.xml') {
    return NextResponse.next()
  }

  // Icons set their own headers too: a visitor's or staff cookie never changes them.
  if (isSiteIconFile(pathname.slice(1))) {
    return NextResponse.next()
  }

  // Search: never cached, noindex but follow.
  if (pathname === '/search' || pathname.startsWith('/search/')) {
    const response = NextResponse.next()
    response.headers.set('Cache-Control', NO_STORE)
    response.headers.set('X-Robots-Tag', 'noindex, follow')
    return response
  }

  const response = NextResponse.next()
  const cookieHeader = request.headers.get('cookie') ?? ''
  const hasDraftParam =
    request.nextUrl.searchParams.has('draft') ||
    request.nextUrl.searchParams.has('preview')
  const hasStaffCookie = STAFF_COOKIE_PATTERN.test(cookieHeader)

  const bypassCache = hasDraftParam || hasStaffCookie
  response.headers.set('Cache-Control', bypassCache ? NO_STORE : PUBLIC_HTML_CACHE)
  if (bypassCache) {
    // Staff/preview views must never be indexed, even if a page's metadata
    // does not know it was rendered in draft mode.
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  }
  return response
}

export const config = {
  // Upload routes are excluded so Next's proxy does not buffer request bodies
  // (10 MB default). Large video and image uploads reach Payload directly.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/media|api/videos).*)'],
}
