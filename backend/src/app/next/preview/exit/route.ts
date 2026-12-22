import { draftMode } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'

import { safePreviewExitPath } from '@/lib/preview'

export const dynamic = 'force-dynamic'

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
}

/** Disable draft mode and return to the same-origin path that was being previewed. */
export async function POST(request: NextRequest) {
  let path = '/'
  try {
    const form = await request.formData()
    path = safePreviewExitPath(form.get('path'))
  } catch {
    path = '/'
  }

  const draft = await draftMode()
  draft.disable()

  const response = NextResponse.redirect(new URL(path, request.url), 303)
  for (const [name, value] of Object.entries(NO_STORE)) response.headers.set(name, value)
  return response
}
