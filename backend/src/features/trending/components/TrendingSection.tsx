import Link from 'next/link'

import { SectionHeader } from '@/components/SectionHeader'
import { TrendingBadge } from '@/components/TrendingBadge'
import { formatDate, toIsoString } from '@/lib/format'
import { articlePath } from '@/lib/urls'
import { isTrendingActive } from '../lib/trending'

type AnyDoc = Record<string, any> & { id: string | number }

/**
 * Homepage "رائج الآن" section (docs/06 4.2, docs/22 2.3): numbered editorial
 * list of up to 5 items, pinned first then active flagged, with a "المزيد"
 * link only when the trendingPage flag is on. Never computed from views/likes.
 */
export function TrendingSection({
  items,
  showMoreHref,
  timeZone,
  now = new Date(),
}: {
  items: AnyDoc[]
  showMoreHref: string | null
  timeZone?: string
  now?: Date
}) {
  const list = items.filter((article) => article && article.id && article.title).slice(0, 5)
  if (list.length === 0) return null
  return (
    <section className="section-block" aria-labelledby="homepage-trending-heading">
      <SectionHeader
        id="homepage-trending-heading"
        title="رائج الآن"
        href={showMoreHref ?? undefined}
      />
      <ol className="ranked-list">
        {list.map((article, index) => {
          const publishedIso = toIsoString(article.publishedAt)
          const active = isTrendingActive(article as never, now)
          return (
            <li key={String(article.id)}>
              <span className="rank-number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <h3 className="text-base md:text-lg font-bold leading-snug">
                  <Link
                    href={articlePath(article)}
                    dir="auto"
                    className="no-underline hover:text-[var(--color-primary)]"
                  >
                    {article.title}
                  </Link>
                </h3>
                <div className="meta-row">
                  {active ? <TrendingBadge /> : null}
                  {publishedIso ? (
                    <time dateTime={publishedIso}>{formatDate(publishedIso, { timeZone })}</time>
                  ) : null}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
