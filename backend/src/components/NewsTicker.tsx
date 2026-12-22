import Link from 'next/link'

import type { QuickNewsItem } from '@/features/quick-news/lib'
import { formatClockTime, toIsoString } from '@/lib/format'
import { type AnyDoc } from '@/lib/public'
import { articlePath } from '@/lib/urls'

type ManualTickerItem = QuickNewsItem & { breaking?: boolean }

type TickerRow = {
  id: string
  title: string
  href: string | null
  iso: string | null
  time: string | null
  breaking: boolean
}

function TickerRowContent({ row }: { row: TickerRow }) {
  return (
    <>
      {row.iso && row.time ? (
        <time className="news-ticker-time" dateTime={row.iso}>
          {row.time}
        </time>
      ) : null}
      <span className="news-ticker-copy">
        {row.breaking ? <span className="news-ticker-flag">عاجل</span> : null}
        <span className="news-ticker-headline" dir="auto">
          {row.title}
        </span>
      </span>
    </>
  )
}

/**
 * Light "على مدار الساعة" news ticker. Rows are manually managed quick
 * headlines followed by chronological latest stories; breaking stories are
 * marked in text, and the newest breaking story gets the accent bar. Static
 * list (no auto-scrolling), ordered and keyboard accessible.
 */
export function NewsTicker({
  articles,
  breakingIds = [],
  highlightId = null,
  timeZone,
  breakingActive = false,
  variant = 'default',
  manualItems = [],
  maxRows,
}: {
  articles: AnyDoc[]
  breakingIds?: Array<string | number>
  highlightId?: string | number | null
  timeZone?: string
  breakingActive?: boolean
  variant?: 'default' | 'rail'
  manualItems?: ManualTickerItem[]
  maxRows?: number
}) {
  const breakingSet = new Set(breakingIds.map((id) => String(id)))
  const hasBreakingArticles = breakingActive && breakingSet.size > 0

  const manualRows: TickerRow[] = manualItems
    .filter((item) => item && item.id && item.title)
    .map((item) => ({
      id: String(item.id),
      title: String(item.title),
      href: item.href ?? null,
      iso: null,
      time: null,
      breaking: Boolean(item.breaking),
    }))

  const articleRows: TickerRow[] = articles
    .filter((article) => article && article.id && article.title)
    .map((article) => {
      const id = String(article.id)
      const iso = toIsoString(article.publishedAt)
      return {
        id,
        title: String(article.title),
        href: articlePath(article),
        iso,
        time: iso ? formatClockTime(iso, { timeZone }) : null,
        breaking: hasBreakingArticles && breakingSet.has(id),
      }
    })

  const allRows = [...manualRows, ...articleRows]
  const rows =
    typeof maxRows === 'number' && maxRows > 0 ? allRows.slice(0, maxRows) : allRows
  if (rows.length === 0) return null

  const hasBreaking = rows.some((row) => row.breaking)
  const kicker = hasBreaking ? 'آخر الأخبار العاجلة' : 'آخر الأخبار'
  const highlightKey =
    highlightId !== null && highlightId !== undefined ? String(highlightId) : null

  return (
    <section
      className={`news-ticker${variant === 'rail' ? ' news-ticker-rail' : ''}`}
      aria-labelledby="news-ticker-heading"
    >
      <div className="news-ticker-head">
        <h2 id="news-ticker-heading" className="news-ticker-title">
          على مدار الساعة
        </h2>
        <p className="news-ticker-kicker">{kicker}</p>
      </div>

      <ol className="news-ticker-grid">
        {rows.map((row) => {
          const highlighted =
            hasBreaking && highlightKey !== null && row.id === highlightKey
          const content = <TickerRowContent row={row} />
          return (
            <li
              key={row.id}
              className={`news-ticker-row${highlighted ? ' is-highlighted' : ''}`}
            >
              {row.href ? (
                <Link href={row.href} className="news-ticker-link">
                  {content}
                </Link>
              ) : (
                <span className="news-ticker-link news-ticker-link-static">
                  {content}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
