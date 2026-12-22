/** XML helpers for sitemap route handlers (docs/07 section 4, docs/09 section 2). */

export const XML_CACHE_CONTROL = 'public, max-age=0, s-maxage=300, stale-while-revalidate=60'

export const XML_CONTENT_TYPE = 'application/xml; charset=utf-8'

export function xmlResponseHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': XML_CONTENT_TYPE,
    'Cache-Control': XML_CACHE_CONTROL,
    ...extra,
  }
}

export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function xmlDeclaration(): string {
  return '<?xml version="1.0" encoding="UTF-8"?>'
}
