import Link from 'next/link'
import type { ReactNode } from 'react'

import type { QuickNewsItem } from '@/features/quick-news/lib'
import type { TickerEntry, TickerSettings } from '@/features/quick-news/ticker'
import { formatClockTime, formatDayMonth, toIsoString } from '@/lib/format'
import type { AnyDoc } from '@/lib/public'
import { articlePath } from '@/lib/urls'
import { quickNewsMediaLabel, quickNewsMediaView, QuickNewsThumb } from './QuickNewsMedia'
import { QuickNewsMediaButton, type QuickNewsMediaView } from './QuickNewsMediaButton'

type TickerRow = {
  id: string
  title: string
  href: string | null
  iso: string | null
  breaking: boolean
  /** Set when a manual headline has an image or video. */
  media: { item: QuickNewsItem; view: QuickNewsMediaView } | null
}

function toRow(entry: TickerEntry<AnyDoc>): TickerRow {
  if (entry.kind === 'headline') {
    const view = quickNewsMediaView(entry.item)
    return {
      id: entry.item.id,
      title: entry.item.title,
      href: entry.item.href,
      iso: toIsoString(entry.item.addedAt),
      breaking: entry.breaking,
      media: view ? { item: entry.item, view } : null,
    }
  }
  return {
    id: String(entry.article.id),
    title: String(entry.article.title),
    href: articlePath(entry.article),
    iso: toIsoString(entry.article.publishedAt),
    breaking: entry.breaking,
    media: null,
  }
}

/** Clock time for today's news; the date for older news, where an hour alone misleads. */
function timeLabel(iso: string, now: Date, timeZone?: string): string {
  const day = formatDayMonth(iso, { timeZone })
  return day === formatDayMonth(now, { timeZone }) ? formatClockTime(iso, { timeZone }) : day
}

function TickerRowContent({
  row,
  time,
}: {
  row: TickerRow
  time: string | null
}) {
  return (
    <>
      {time || row.breaking ? (
        <span className="news-ticker-meta">
          {row.breaking ? <span className="news-ticker-flag">عاجل</span> : null}
          {row.iso && time ? (
            <time className="news-ticker-time" dateTime={row.iso}>
              {time}
            </time>
          ) : null}
        </span>
      ) : null}
      <span className="news-ticker-headline" dir="auto">
        {row.title}
      </span>
    </>
  )
}

/** The headline opens its link; without one it opens its own image or video. */
function TickerRowBody({ row, children }: { row: TickerRow; children: ReactNode }) {
  const { media } = row
  const text = row.href ? (
    <Link href={row.href} className="news-ticker-link">
      {children}
    </Link>
  ) : (
    <span className="news-ticker-link news-ticker-link-static">{children}</span>
  )
  if (!media) return text

  const label = quickNewsMediaLabel(media.view)
  const thumb = <QuickNewsThumb item={media.item} />
  return row.href ? (
    <>
      {text}
      <QuickNewsMediaButton
        view={media.view}
        className="news-ticker-thumb"
        label={`${label}: ${row.title}`}
      >
        {thumb}
      </QuickNewsMediaButton>
    </>
  ) : (
    <QuickNewsMediaButton view={media.view} className="news-ticker-link">
      {children}
      <span className="news-ticker-thumb">{thumb}</span>
      <span className="sr-only">{label}</span>
    </QuickNewsMediaButton>
  )
}

/**
 * "على مدار الساعة" box beside the homepage top stories. Static, ordered list:
 * on desktop it is as tall as the stories beside it and longer lists scroll
 * inside it. Content, order and look come from the homepage settings.
 */
export function NewsTicker({
  entries,
  settings,
  now,
  timeZone,
}: {
  entries: Array<TickerEntry<AnyDoc>>
  settings: TickerSettings
  now: Date
  timeZone?: string
}) {
  const rows = entries.map(toRow)
  if (rows.length === 0) return null

  // The newest breaking row, whichever order the list uses.
  const newestBreaking = rows.find((row) => row.breaking)
  const highlightId = settings.highlightBreaking ? newestBreaking?.id : undefined

  return (
    <section
      className="news-ticker news-ticker-rail"
      data-ticker-style={settings.style}
      aria-labelledby="news-ticker-heading"
    >
      <div className="news-ticker-head">
        <h2 id="news-ticker-heading" className="news-ticker-title">
          {settings.title}
        </h2>
        <p className="news-ticker-kicker">
          {newestBreaking ? 'آخر الأخبار العاجلة' : 'آخر الأخبار'}
        </p>
      </div>

      <ol className="news-ticker-list">
        {rows.map((row) => (
          <li
            key={row.id}
            className={`news-ticker-row${row.breaking ? ' is-breaking' : ''}${
              row.id === highlightId ? ' is-highlighted' : ''
            }${row.media ? ' has-media' : ''}`}
          >
            <TickerRowBody row={row}>
              <TickerRowContent
                row={row}
                time={
                  settings.showTime && row.iso ? timeLabel(row.iso, now, timeZone) : null
                }
              />
            </TickerRowBody>
          </li>
        ))}
      </ol>
    </section>
  )
}
