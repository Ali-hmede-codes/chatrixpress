import config from '@payload-config'
import { draftMode } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { getUserId, getUserRole } from '@/access'
import {
  parsePreviewTarget,
  previewSecretMatches,
} from '@/lib/preview'
import {
  authorizePreviewTarget,
  type PreviewUser,
} from '@/lib/preview.server'

export const dynamic = 'force-dynamic'

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
}

function previewError(status: number, message: string) {
  return new NextResponse(message, {
    status,
    headers: {
      ...NO_STORE,
      'Content-Type': 'text/plain; charset=utf-8',
    },
  })
}

/**
 * Staff preview entrypoint: `/next/preview?secret=...&path=/article/...`.
 * Requires the shared secret AND an authenticated staff session. The staff
 * user's access rules decide which draft may be previewed.
 */
export async function GET(request: NextRequest) {
  const secret = request.nextUrl.searchParams.get('secret')
  if (!previewSecretMatches(secret)) {
    return previewError(401, 'Invalid preview credentials.')
  }

  const target = parsePreviewTarget(request.nextUrl.searchParams.get('path'))
  if (!target) return previewError(400, 'Invalid preview path.')

  const payload = await getPayload({ config })
  let user: PreviewUser | null = null
  try {
    const auth = await payload.auth({ headers: request.headers })
    const role = getUserRole(auth.user)
    const id = getUserId(auth.user)
    if (role && id !== null) {
      user = auth.user as unknown as PreviewUser
    }
  } catch (error) {
    console.error('[preview] authentication check failed.', error)
  }
  if (!user) {
    return previewError(401, 'Staff authentication required.')
  }

  const canonicalPath = await authorizePreviewTarget(payload, target, user)
  if (!canonicalPath) return previewError(403, 'You cannot preview this document.')

  const draft = await draftMode()
  draft.enable()

  const response = NextResponse.redirect(new URL(canonicalPath, request.url))
  for (const [name, value] of Object.entries(NO_STORE)) response.headers.set(name, value)
  return response
}
