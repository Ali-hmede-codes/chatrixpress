import Link from 'next/link'
import type { CSSProperties } from 'react'

import type { QuickNewsItem } from '@/features/quick-news/lib'
import { formatClockTime, toIsoString } from '@/lib/format'
import { articlePath } from '@/lib/urls'
import type { AnyDoc } from '@/lib/public'
import { QuickNewsMediaIcon, quickNewsMediaLabel, quickNewsMediaView } from './QuickNewsMedia'
import { QuickNewsMediaButton, type QuickNewsMediaView } from './QuickNewsMediaButton'

type NewsTickerBarItem = {
  id: string
  href: string | null
  title: string
  time: string
  iso: string | null
  breaking: boolean
  media: QuickNewsMediaView | null
}

function TickerItem({
  item,
  duplicate = false,
}: {
  item: NewsTickerBarItem
  duplicate?: boolean
}) {
  const content = (
    <>
      {item.breaking ? <span className="news-ticker-bar-urgent">عاجل</span> : null}
      <span className="news-ticker-bar-title" dir="auto">
        {item.title}
      </span>
      {item.iso ? (
        <time dateTime={item.iso} className="news-ticker-bar-time">
          {item.time}
        </time>
      ) : null}
    </>
  )
  return (
    <li className="news-ticker-bar-item">
      {item.href ? (
        <Link
          href={item.href}
          className="news-ticker-bar-link"
          tabIndex={duplicate ? -1 : undefined}
        >
          {content}
        </Link>
      ) : item.media ? (
        <QuickNewsMediaButton
          view={item.media}
          className="news-ticker-bar-link"
          tabIndex={duplicate ? -1 : undefined}
        >
          {content}
          <QuickNewsMediaIcon view={item.media} />
          <span className="sr-only">{quickNewsMediaLabel(item.media)}</span>
        </QuickNewsMediaButton>
      ) : (
        <span className="news-ticker-bar-link news-ticker-bar-link-static" dir="auto">
          {content}
        </span>
      )}
      <span className="news-ticker-bar-sep" aria-hidden="true" />
    </li>
  )
}

/**
 * Animated top news bar. It is entirely server-rendered: the marquee is CSS,
 * motion pauses on hover/focus, and reduced-motion users get a static strip.
 */
export function NewsTickerBar({
  articles,
  breakingIds = [],
  headlines = [],
  timeZone,
  label = 'آخر الأخبار',
}: {
  articles: AnyDoc[]
  breakingIds?: Array<string | number>
  /** Manual headlines, breaking or normal; they come before the articles. */
  headlines?: QuickNewsItem[]
  timeZone?: string
  label?: string
}) {
  const breakingSet = new Set(breakingIds.map((id) => String(id)))
  const manualItems: NewsTickerBarItem[] = headlines
    .filter((item) => item && item.id && item.title)
    .map((item) => ({
      id: item.id,
      href: item.href,
      title: item.title,
      time: '',
      iso: null,
      breaking: item.breaking,
      media: quickNewsMediaView(item),
    }))
  const articleItems: NewsTickerBarItem[] = articles
    .filter((article) => article && article.id && article.title)
    .map((article) => {
      const iso = toIsoString(article.publishedAt)
      const time = iso ? formatClockTime(iso, { timeZone }) : ''
      return {
        id: String(article.id),
        href: articlePath(article),
        title: String(article.title),
        time,
        iso,
        breaking: breakingSet.has(String(article.id)),
        media: null,
      }
    })
  const items = [...manualItems, ...articleItems].slice(0, 10)
  if (items.length === 0) return null

  const duration = Math.max(22, items.length * 5)
  const trackStyle = { '--news-ticker-duration': `${duration}s` } as CSSProperties

  return (
    <section className="news-ticker-bar" aria-label="شريط الأخبار">
      <div className="news-ticker-bar-inner">
        <span className="news-ticker-bar-label">{label}</span>
        <div className="news-ticker-bar-viewport">
          <div className="news-ticker-bar-track" style={trackStyle}>
            <ul className="news-ticker-bar-list">
              {items.map((item) => (
                <TickerItem key={item.id} item={item} />
              ))}
            </ul>
            <ul className="news-ticker-bar-list" aria-hidden="true">
              {items.map((item) => (
                <TickerItem key={`${item.id}-duplicate`} item={item} duplicate />
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
