import Link from 'next/link'

import { MediaImage } from './MediaImage'
import { ArticleTypeBadge } from './ArticleTypeBadge'
import { ArticleMeta } from './ArticleMeta'
import { VideoBadge } from './VideoBadge'
import type { CategoryNode } from '@/lib/categories'
import { relationDoc } from '@/lib/public'
import { articlePath, categoryPath } from '@/lib/urls'

type AnyDoc = Record<string, any> & { id: string | number }

export type ArticleCardVariant = 'hero' | 'secondary' | 'grid' | 'compact'

export type ArticleCardProps = {
  article: AnyDoc
  variant?: ArticleCardVariant
  priority?: boolean
  allCategories?: CategoryNode[]
  timeZone?: string
  showReadingTime?: boolean
  showExcerpt?: boolean
  showAuthor?: boolean
  headingLevel?: 'h2' | 'h3'
  /** Image `sizes` for the grid variant when its layout differs from the default. */
  sizes?: string
}

function categoryInfo(article: AnyDoc, allCategories: CategoryNode[]) {
  const category = relationDoc(article.category)
  if (!category || typeof category.slug !== 'string' || !category.slug) return null
  return {
    title: typeof category.title === 'string' && category.title.trim() ? category.title : category.slug,
    href: categoryPath(category as never, allCategories),
  }
}

/**
 * Shared article card (docs/06 section 5): hero, secondary, grid and compact
 * variants. Respects cardStyle tokens through CSS variables (`.card`), uses
 * lazy images everywhere except the explicit hero priority image, and never
 * displays view/like counts.
 */
export function ArticleCard({
  article,
  variant = 'grid',
  priority = false,
  allCategories = [],
  timeZone,
  showReadingTime = false,
  showExcerpt = true,
  showAuthor = true,
  headingLevel,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px',
}: ArticleCardProps) {
  const href = articlePath(article)
  const title = typeof article.title === 'string' ? article.title : ''
  const excerpt = typeof article.excerpt === 'string' ? article.excerpt.trim() : ''
  const category = categoryInfo(article, allCategories)
  const titleTag = headingLevel ?? (variant === 'hero' ? 'h2' : 'h3')
  const TitleTag = titleTag

  const categoryLink = category ? (
    <Link href={category.href} className="story-category">
      {category.title}
    </Link>
  ) : null

  if (variant === 'hero') {
    return (
      <article className="article-card article-card-hero flex flex-col gap-4 min-w-0">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="article-card-media article-card-media-hero block overflow-hidden"
          style={{ borderRadius: 'var(--radius)' }}
        >
          <MediaImage
            media={article.coverImage}
            preferredSize="hero"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 900px, 760px"
            priority={priority}
            cover
          />
        </Link>
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {categoryLink}
            <ArticleTypeBadge articleType={article.articleType} />
            <VideoBadge videoUrl={article.videoUrl} videoFile={article.videoFile} content={article.content} />
          </div>
          <TitleTag className="text-2xl md:text-4xl font-extrabold leading-snug">
            <Link href={href} dir="auto" className="no-underline hover:text-[var(--color-primary)]">
              {title}
            </Link>
          </TitleTag>
          {showExcerpt && excerpt ? (
            <p className="article-excerpt line-clamp-3" dir="auto">
              {excerpt}
            </p>
          ) : null}
          <ArticleMeta
            article={article}
            timeZone={timeZone}
            showAuthor={showAuthor}
            showReadingTime={showReadingTime}
          />
        </div>
      </article>
    )
  }

  if (variant === 'secondary') {
    return (
      <article className="article-card article-card-secondary flex flex-col gap-2 min-w-0">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="article-card-media article-card-media-secondary block overflow-hidden"
          style={{ borderRadius: 'var(--radius)' }}
        >
          <MediaImage
            media={article.coverImage}
            preferredSize="medium"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 40vw, 320px"
            cover
          />
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          {categoryLink}
          <ArticleTypeBadge articleType={article.articleType} />
          <VideoBadge videoUrl={article.videoUrl} videoFile={article.videoFile} content={article.content} />
        </div>
        <h3 className="text-base md:text-lg font-bold leading-snug">
          <Link href={href} dir="auto" className="no-underline hover:text-[var(--color-primary)]">
            {title}
          </Link>
        </h3>
        <ArticleMeta article={article} timeZone={timeZone} showAuthor={false} showReadingTime={false} />
      </article>
    )
  }

  if (variant === 'compact') {
    return (
      <article className="article-card article-card-compact flex items-start gap-3 min-w-0 py-3 border-b border-[var(--color-border)] last:border-b-0">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="article-card-media article-card-media-compact block shrink-0 overflow-hidden"
          style={{ borderRadius: 'var(--radius)', width: '6rem' }}
        >
          <MediaImage
            media={article.coverImage}
            preferredSize="thumbnail"
            sizes="96px"
            cover
          />
        </Link>
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryLink}
            <ArticleTypeBadge articleType={article.articleType} />
            <VideoBadge videoUrl={article.videoUrl} videoFile={article.videoFile} content={article.content} />
          </div>
          <h3 className="text-sm md:text-base font-bold leading-snug">
            <Link href={href} dir="auto" className="no-underline hover:text-[var(--color-primary)]">
              {title}
            </Link>
          </h3>
          <ArticleMeta article={article} timeZone={timeZone} showAuthor={false} showReadingTime={false} />
        </div>
      </article>
    )
  }

  // grid
  return (
    <article className="card article-card article-card-grid h-full">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="article-card-media article-card-media-grid block overflow-hidden"
      >
        <MediaImage
          media={article.coverImage}
          preferredSize="medium"
          sizes={sizes}
          cover
        />
      </Link>
      <div className="article-card-body">
        <div className="article-card-kicker">
          {categoryLink}
          <ArticleTypeBadge articleType={article.articleType} />
          <VideoBadge videoUrl={article.videoUrl} videoFile={article.videoFile} content={article.content} />
        </div>
        <h3 className="article-card-title">
          <Link href={href} dir="auto" className="no-underline">
            {title}
          </Link>
        </h3>
        {showExcerpt && excerpt ? (
          <p className="article-card-excerpt" dir="auto">
            {excerpt}
          </p>
        ) : null}
        <ArticleMeta
          article={article}
          timeZone={timeZone}
          showAuthor={showAuthor}
          showReadingTime={showReadingTime}
          className="article-card-meta"
        />
      </div>
    </article>
  )
}
