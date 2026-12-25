import Link from 'next/link'

import { formatDate, toIsoString } from '@/lib/format'
import { calculateReadingTime, formatReadingTime } from '@/features/reading-time/lib/readingTime'
import { relationDoc, relationId } from '@/lib/public'
import { authorPath } from '@/lib/urls'

type AnyDoc = Record<string, any>

/**
 * Article byline row: author (text, no author links in v1), published date
 * with ISO <time>, "آخر تحديث" only when updated after publish, and the
 * editorial reading-time hint when the readingTime flag is on.
 */
export function ArticleMeta({
  article,
  timeZone,
  showAuthor = true,
  showDate = true,
  showReadingTime = false,
  className,
}: {
  article: AnyDoc
  timeZone?: string
  showAuthor?: boolean
  showDate?: boolean
  showReadingTime?: boolean
  className?: string
}) {
  const authorDoc = relationDoc(article.author)
  const authorId = relationId(article.author)
  const authorName =
    (authorDoc && typeof authorDoc.name === 'string' && authorDoc.name.trim()) ||
    (typeof article.authorName === 'string' ? article.authorName.trim() : '')
  const authorHref =
    authorId !== null && authorName ? authorPath({ id: authorId, name: authorName }) : null
  const publishedIso = toIsoString(article.publishedAt)
  const updatedIso = toIsoString(article.updatedAt)
  const publishedText = publishedIso ? formatDate(publishedIso, { timeZone }) : ''
  const updatedText = updatedIso ? formatDate(updatedIso, { timeZone }) : ''
  const showUpdated =
    Boolean(publishedIso && updatedIso) &&
    new Date(updatedIso as string).getTime() - new Date(publishedIso as string).getTime() >= 60_000
  const minutes = showReadingTime ? calculateReadingTime(article.content) : null

  return (
    <div className={className ? `meta-row ${className}` : 'meta-row'}>
      {showAuthor && authorName ? (
        authorHref ? (
          <Link href={authorHref} className="meta-author" dir="auto">
            {authorName}
          </Link>
        ) : (
          <span dir="auto">{authorName}</span>
        )
      ) : null}
      {showDate && publishedIso ? <time dateTime={publishedIso}>{publishedText}</time> : null}
      {showDate && showUpdated && updatedIso ? (
        <span className="meta-updated">
          آخر تحديث: <time dateTime={updatedIso}>{updatedText}</time>
        </span>
      ) : null}
      {minutes ? <span>{formatReadingTime(minutes)}</span> : null}
    </div>
  )
}
