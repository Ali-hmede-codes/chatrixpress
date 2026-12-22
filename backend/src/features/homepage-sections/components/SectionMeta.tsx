import { formatSectionWhen } from '../format'
import { relationDoc, type AnyDoc } from '@/lib/public'
import { toIsoString } from '@/lib/format'

/**
 * Source/category + timestamp line shared by all new section designs. The
 * category is plain text (not a nested link) so overlay cards stay clickable
 * without nesting anchors.
 */
export function SectionMeta({
  article,
  fallbackCategoryTitle,
  timeZone,
}: {
  article: AnyDoc
  fallbackCategoryTitle?: string
  timeZone?: string
}) {
  const category = relationDoc(article.category)
  const categoryTitle =
    (typeof category?.title === 'string' && category.title.trim()) ||
    (typeof fallbackCategoryTitle === 'string' ? fallbackCategoryTitle.trim() : '')
  const iso = toIsoString(article.publishedAt)
  const when = formatSectionWhen(iso, timeZone)
  if (!categoryTitle && !when) return null
  return (
    <div className="media-meta">
      {categoryTitle ? (
        <span className="media-meta-source" dir="auto">
          {categoryTitle}
        </span>
      ) : null}
      {iso && when ? <time dateTime={iso}>{when}</time> : null}
    </div>
  )
}
