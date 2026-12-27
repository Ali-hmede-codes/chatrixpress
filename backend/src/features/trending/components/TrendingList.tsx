import type { CSSProperties } from 'react'

import {
  MediaRow,
  OverlayCard,
} from '@/features/homepage-sections/components/ArticleVisuals'
import type { AnyDoc } from '@/lib/public'

/** The first story as a large image, and up to four numbered rows beside it. */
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
      <li className="trending-lead">
        <OverlayCard
          article={lead}
          timeZone={timeZone}
          sizes="(max-width: 1023px) 100vw, 620px"
          preferredSize="large"
          headingLevel={headingLevel}
          priority={priority}
        />
        <span className="trending-lead-rank" aria-hidden="true">
          1
        </span>
      </li>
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
