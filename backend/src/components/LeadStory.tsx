import Link from 'next/link'

import type { CategoryNode } from '@/lib/categories'
import { formatDate, toIsoString } from '@/lib/format'
import { relationDoc, relationId, type AnyDoc } from '@/lib/public'
import { articlePath, authorPath, categoryPath } from '@/lib/urls'
import { ArticleTypeBadge } from './ArticleTypeBadge'
import { MediaImage } from './MediaImage'
import { VideoBadge } from './VideoBadge'

function categoryInfo(article: AnyDoc, allCategories: CategoryNode[]) {
  const category = relationDoc(article.category)
  if (!category || typeof category.slug !== 'string' || !category.slug) return null
  return {
    title:
      typeof category.title === 'string' && category.title.trim()
        ? category.title.trim()
        : category.slug,
    href: categoryPath(category as never, allCategories),
  }
}

/**
 * Lead story for the homepage: one strong image, clear kicker, large headline,
 * lead paragraph, and restrained metadata. Keeps the reading hierarchy that a
 * news site needs instead of wrapping the main story in a generic card.
 */
export function LeadStory({
  article,
  allCategories = [],
  timeZone,
  priority = false,
}: {
  article: AnyDoc
  allCategories?: CategoryNode[]
  timeZone?: string
  priority?: boolean
}) {
  const href = articlePath(article)
  const title = typeof article.title === 'string' ? article.title : ''
  const excerpt = typeof article.excerpt === 'string' ? article.excerpt.trim() : ''
  const category = categoryInfo(article, allCategories)
  const authorId = relationId(article.author)
  const authorName =
    (typeof relationDoc(article.author)?.name === 'string' &&
      String(relationDoc(article.author)?.name).trim()) ||
    (typeof article.authorName === 'string' ? article.authorName.trim() : '')
  const authorHref =
    authorId !== null && authorName ? authorPath({ id: authorId, name: authorName }) : null
  const publishedIso = toIsoString(article.publishedAt)
  const cover = relationDoc(article.coverImage)

  return (
    <article className="lead-story">
      {cover ? (
        <Link
          href={href}
          className="lead-story-media"
          tabIndex={-1}
          aria-hidden="true"
        >
          <MediaImage
            media={cover}
            preferredSize="hero"
            sizes="(max-width: 900px) 100vw, 760px"
            priority={priority}
            cover
          />
        </Link>
      ) : null}

      <div className="lead-story-copy">
        <div className="lead-story-kicker">
          {category ? (
            <Link href={category.href} className="story-category">
              <span dir="auto">{category.title}</span>
            </Link>
          ) : null}
          <ArticleTypeBadge articleType={article.articleType} />
          <VideoBadge videoUrl={article.videoUrl} videoFile={article.videoFile} content={article.content} />
        </div>
        <h2 className="lead-story-title">
          <Link href={href} dir="auto">
            {title}
          </Link>
        </h2>
        {excerpt ? (
          <p className="lead-story-excerpt" dir="auto">
            {excerpt}
          </p>
        ) : null}
        <div className="lead-story-meta">
          {authorName ? (
            authorHref ? (
              <Link href={authorHref} className="story-author" dir="auto">
                {authorName}
              </Link>
            ) : (
              <span className="story-author" dir="auto">
                {authorName}
              </span>
            )
          ) : null}
          {publishedIso ? (
            <time dateTime={publishedIso}>{formatDate(publishedIso, { timeZone })}</time>
          ) : null}
        </div>
      </div>
    </article>
  )
}
