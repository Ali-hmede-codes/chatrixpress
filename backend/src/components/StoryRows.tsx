import Link from 'next/link'

import type { CategoryNode } from '@/lib/categories'
import { formatListTime, toIsoString } from '@/lib/format'
import { relationDoc, type AnyDoc } from '@/lib/public'
import { articlePath, categoryPath } from '@/lib/urls'
import { ArticleTypeBadge } from './ArticleTypeBadge'
import { MediaImage } from './MediaImage'

/** Stories in two columns with the picture at the end of each row (article page). */
export function StoryRows({
  articles,
  allCategories,
  timeZone,
  showExcerpt = false,
}: {
  articles: AnyDoc[]
  allCategories: CategoryNode[]
  timeZone?: string
  showExcerpt?: boolean
}) {
  return (
    <div className="story-rows">
      {articles.map((article) => {
        const href = articlePath(article)
        const category = relationDoc(article.category)
        const cover = relationDoc(article.coverImage)
        const publishedIso = toIsoString(article.publishedAt)
        return (
          <article className="story-rows-item" key={String(article.id)}>
            <div className="story-rows-copy">
              <h3 className="story-rows-title">
                <Link href={href} dir="auto">
                  {article.title}
                </Link>
              </h3>
              <div className="story-row-meta">
                {category?.slug ? (
                  <Link href={categoryPath(category as never, allCategories)} className="story-category">
                    <span dir="auto">{category.title || category.slug}</span>
                  </Link>
                ) : null}
                <ArticleTypeBadge articleType={article.articleType} />
                {publishedIso ? (
                  <time dateTime={publishedIso}>{formatListTime(publishedIso, { timeZone })}</time>
                ) : null}
              </div>
              {showExcerpt && article.excerpt ? (
                <p className="story-rows-excerpt" dir="auto">
                  {article.excerpt}
                </p>
              ) : null}
            </div>
            {cover ? (
              <Link href={href} className="story-rows-media" tabIndex={-1} aria-hidden="true">
                <MediaImage
                  media={cover}
                  preferredSize="small"
                  sizes="(max-width: 640px) 120px, 200px"
                  cover
                />
              </Link>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}
