import type { CSSProperties } from 'react'

import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { PlayIcon } from '@/components/icons'
import { articleCopy, MediaRow } from '@/features/homepage-sections/components/ArticleVisuals'
import { SectionMeta } from '@/features/homepage-sections/components/SectionMeta'
import type { AnyDoc } from '@/lib/public'

/** The first story with a large image, and up to four numbered rows beside it. */
export function TrendingFeature({
  items,
  timeZone,
  headingLevel = 'h3',
  priority = false,
}: {
  items: AnyDoc[]
  timeZone?: string
  headingLevel?: 'h2' | 'h3'
  priority?: boolean
}) {
  const [lead, ...rows] = items
  if (!lead) return null
  return (
    <ol
      className={rows.length > 0 ? 'trending-feature' : 'trending-feature trending-feature-single'}
      style={{ '--trending-rows': Math.max(1, rows.length) } as CSSProperties}
    >
      <TrendingLead
        article={lead}
        timeZone={timeZone}
        headingLevel={headingLevel}
        priority={priority}
      />
      {rows.map((article, index) => (
        <TrendingRow
          key={String(article.id)}
          article={article}
          rank={index + 2}
          timeZone={timeZone}
          headingLevel={headingLevel}
        />
      ))}
    </ol>
  )
}

function TrendingLead({
  article,
  timeZone,
  headingLevel: TitleTag,
  priority,
}: {
  article: AnyDoc
  timeZone?: string
  headingLevel: 'h2' | 'h3'
  priority: boolean
}) {
  const { title, excerpt, href, cover, isVideo } = articleCopy(article)
  return (
    <li className="trending-lead">
      <div className="trending-lead-media">
        <Link href={href} tabIndex={-1} aria-hidden="true">
          <MediaImage
            media={cover}
            preferredSize="large"
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 55vw, 660px"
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
      <div className="trending-lead-copy">
        <span className="trending-rank" aria-hidden="true">
          1
        </span>
        <div className="trending-lead-text">
          <SectionMeta article={article} timeZone={timeZone} />
          <TitleTag className="trending-lead-title">
            <Link href={href} dir="auto">
              {title}
            </Link>
          </TitleTag>
          {excerpt ? (
            <p className="trending-lead-excerpt" dir="auto">
              {excerpt}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  )
}

/** One numbered story with a small image. */
export function TrendingRow({
  article,
  rank,
  timeZone,
  headingLevel = 'h3',
  showExcerpt = false,
}: {
  article: AnyDoc
  rank: number
  timeZone?: string
  headingLevel?: 'h2' | 'h3'
  showExcerpt?: boolean
}) {
  return (
    <li className="trending-row">
      <span className="trending-rank" aria-hidden="true">
        {rank}
      </span>
      <MediaRow
        article={article}
        timeZone={timeZone}
        sizes="(max-width: 639px) 96px, 128px"
        preferredSize="small"
        headingLevel={headingLevel}
        showExcerpt={showExcerpt}
      />
    </li>
  )
}
