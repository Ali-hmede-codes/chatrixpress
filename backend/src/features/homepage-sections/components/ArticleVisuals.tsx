import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { PlayIcon } from '@/components/icons'
import { relationDoc, type AnyDoc } from '@/lib/public'
import { articlePath } from '@/lib/urls'
import { articleHasVideo } from '@/lib/video'
import { SectionMeta } from './SectionMeta'

export type VisualArticleProps = {
  article: AnyDoc
  fallbackCategoryTitle?: string
  timeZone?: string
  className?: string
  sizes: string
  preferredSize?: string
  priority?: boolean
  showMeta?: boolean
  headingLevel?: 'h2' | 'h3'
}

export function articleCopy(article: AnyDoc) {
  const title = typeof article.title === 'string' ? article.title.trim() : ''
  const excerpt = typeof article.excerpt === 'string' ? article.excerpt.trim() : ''
  return {
    title,
    excerpt,
    href: articlePath(article),
    cover: relationDoc(article.coverImage),
    isVideo: articleHasVideo(article),
  }
}

/** Dark image-overlay card used for the big feature areas and video tiles. */
export function OverlayCard({
  article,
  fallbackCategoryTitle,
  timeZone,
  className,
  sizes,
  preferredSize = 'large',
  priority = false,
  showMeta = true,
  headingLevel = 'h3',
}: VisualArticleProps) {
  const { title, href, cover, isVideo } = articleCopy(article)
  if (!title) return null
  const TitleTag = headingLevel
  return (
    <article className={className ? `media-overlay-card ${className}` : 'media-overlay-card'}>
      <div className="media-overlay-media">
        <Link href={href} className="media-overlay-image" tabIndex={-1} aria-hidden="true">
          <MediaImage
            media={cover}
            preferredSize={preferredSize}
            sizes={sizes}
            priority={priority}
            cover
          />
        </Link>
        <span className="media-overlay-scrim" aria-hidden="true" />
        {isVideo ? (
          <span className="media-play media-play-overlay" aria-hidden="true">
            <PlayIcon />
          </span>
        ) : null}
        <div className="media-overlay-copy">
          {showMeta ? (
            <SectionMeta
              article={article}
              fallbackCategoryTitle={fallbackCategoryTitle}
              timeZone={timeZone}
            />
          ) : null}
          <TitleTag className="media-overlay-title">
            <Link href={href} dir="auto">
              {title}
            </Link>
          </TitleTag>
        </div>
      </div>
    </article>
  )
}

/** Image-on-top card (image, optional play badge, meta, title). */
export function MediaCard({
  article,
  fallbackCategoryTitle,
  timeZone,
  className,
  sizes,
  preferredSize = 'medium',
  priority = false,
  showMeta = true,
  headingLevel = 'h3',
}: VisualArticleProps) {
  const { title, href, cover, isVideo } = articleCopy(article)
  if (!title) return null
  const TitleTag = headingLevel
  return (
    <article className={className ? `media-card ${className}` : 'media-card'}>
      <div className="media-card-media">
        <Link href={href} tabIndex={-1} aria-hidden="true">
          <MediaImage
            media={cover}
            preferredSize={preferredSize}
            sizes={sizes}
            priority={priority}
            cover
          />
        </Link>
        {isVideo ? (
          <span className="media-play media-play-card" aria-hidden="true">
            <PlayIcon />
          </span>
        ) : null}
      </div>
      <div className="media-card-copy">
        {showMeta ? (
          <SectionMeta
            article={article}
            fallbackCategoryTitle={fallbackCategoryTitle}
            timeZone={timeZone}
          />
        ) : null}
        <TitleTag className="media-card-title">
          <Link href={href} dir="auto">
            {title}
          </Link>
        </TitleTag>
      </div>
    </article>
  )
}

/** Horizontal thumbnail + text row used inside the list designs. */
export function MediaRow({
  article,
  fallbackCategoryTitle,
  timeZone,
  className,
  sizes,
  preferredSize = 'small',
  showMeta = true,
  showExcerpt = false,
  headingLevel = 'h3',
}: VisualArticleProps & { showExcerpt?: boolean }) {
  const { title, excerpt, href, cover, isVideo } = articleCopy(article)
  if (!title) return null
  const TitleTag = headingLevel
  return (
    <article className={className ? `media-row ${className}` : 'media-row'}>
      <div className="media-row-thumb">
        <Link href={href} tabIndex={-1} aria-hidden="true">
          <MediaImage media={cover} preferredSize={preferredSize} sizes={sizes} cover />
        </Link>
        {isVideo ? (
          <span className="media-play media-play-row" aria-hidden="true">
            <PlayIcon />
          </span>
        ) : null}
      </div>
      <div className="media-row-copy">
        {showMeta ? (
          <SectionMeta
            article={article}
            fallbackCategoryTitle={fallbackCategoryTitle}
            timeZone={timeZone}
          />
        ) : null}
        <TitleTag className="media-row-title">
          <Link href={href} dir="auto">
            {title}
          </Link>
        </TitleTag>
        {showExcerpt && excerpt ? (
          <p className="media-row-excerpt" dir="auto">
            {excerpt}
          </p>
        ) : null}
      </div>
    </article>
  )
}
