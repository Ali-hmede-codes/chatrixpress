import { buildAdsTxt } from '@/features/ads/lib/networks'
import { getAdSettings } from '@/features/ads/lib/server'

export const dynamic = 'force-dynamic'

/** Who may sell ads on this site. Built from the ad settings page (docs/26). */
export async function GET(): Promise<Response> {
  const settings = await getAdSettings()
  // A temporary failure must not tell ad networks that the file is gone.
  if (!settings) return new Response('', { status: 503, headers: { 'Cache-Control': 'no-store' } })
  const body = buildAdsTxt(settings)
  return new Response(body || 'Not found\n', {
    status: body ? 200 : 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
