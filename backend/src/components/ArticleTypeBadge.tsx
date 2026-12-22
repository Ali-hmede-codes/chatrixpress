import { articleTypeLabel } from '@/lib/seo/effective'

/** Text badge for non-news article types: تحليل / رأي / مقابلة (never color-only). */
export function ArticleTypeBadge({ articleType }: { articleType?: unknown }) {
  const label = articleTypeLabel(articleType)
  if (!label) return null
  return <span className="badge badge-outline">{label}</span>
}
