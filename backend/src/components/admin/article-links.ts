export type ArticleStatus = 'published' | 'draft'

/** Articles list URL, optionally filtered through Payload's own list query. */
export function articleListHref(status: ArticleStatus | null = null, search = ''): string {
  const params = new URLSearchParams()
  if (status) params.set('where[or][0][and][0][_status][equals]', status)
  if (search) params.set('search', search)
  const query = params.toString()
  return `/admin/collections/articles${query ? `?${query}` : ''}`
}
