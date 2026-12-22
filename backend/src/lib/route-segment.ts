/**
 * Decode one dynamic route segment. Next.js 16 passes non-ASCII route params
 * percent-encoded (verified with Arabic slugs/category paths), so pages decode
 * once before doing lookups or building canonical/redirect paths.
 */
export function decodeRouteSegment(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}
