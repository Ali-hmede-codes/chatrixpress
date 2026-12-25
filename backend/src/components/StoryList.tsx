import Link from 'next/link'

import type { CategoryNode } from '@/lib/categories'
import { formatDate, formatListTime, toIsoString } from '@/lib/format'
import { relationDoc, type AnyDoc } from '@/lib/public'
import { articlePath, categoryPath } from '@/lib/urls'
import { ArticleTypeBadge } from './ArticleTypeBadge'
import { MediaImage } from './MediaImage'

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
 * Compact, readable story list used for the homepage sidebar and latest news.
 * `media` rows keep a small thumbnail; `text` rows are dense editorial lines.
 */
export function StoryList({
  articles,
  allCategories = [],
  timeZone,
  variant = 'text',
  showTime = false,
}: {
  articles: AnyDoc[]
  allCategories?: CategoryNode[]
  timeZone?: string
  variant?: 'media' | 'text'
  /** Show the hour for today's and yesterday's stories instead of a plain date. */
  showTime?: boolean
}) {
  const list = articles.filter((article) => article && article.id && article.title)
  if (list.length === 0) return null

  return (
    <div className={`story-list story-list-${variant}`}>
      {list.map((article) => {
        const href = articlePath(article)
        const title = typeof article.title === 'string' ? article.title : ''
        const category = categoryInfo(article, allCategories)
        const publishedIso = toIsoString(article.publishedAt)
        const cover = variant === 'media' ? relationDoc(article.coverImage) : null

        return (
          <article className="story-row" key={String(article.id)}>
            {cover ? (
              <Link
                href={href}
                className="story-thumb"
                tabIndex={-1}
                aria-hidden="true"
              >
                <MediaImage media={cover} preferredSize="thumbnail" sizes="104px" cover />
              </Link>
            ) : null}
            <div className="story-row-copy">
              <div className="story-row-meta">
                {category ? (
                  <Link href={category.href} className="story-category">
                    <span dir="auto">{category.title}</span>
                  </Link>
                ) : null}
                <ArticleTypeBadge articleType={article.articleType} />
                {publishedIso ? (
                  <time dateTime={publishedIso}>
                    {showTime
                      ? formatListTime(publishedIso, { timeZone })
                      : formatDate(publishedIso, { timeZone })}
                  </time>
                ) : null}
              </div>
              <h3 className="story-row-title">
                <Link href={href} dir="auto">
                  {title}
                </Link>
              </h3>
            </div>
          </article>
        )
      })}
    </div>
  )
}
