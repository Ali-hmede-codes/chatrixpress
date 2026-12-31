import Link from 'next/link'

import { calendarDayKey, formatClockTime, formatListTime, resolveTimeZone } from '@/lib/format'
import { BRIEF_TITLE, type BriefItem } from '../lib/brief'
import type { PublicBrief } from '../lib/server'
import { NewsBriefRail } from './NewsBriefRail'

const TITLE_ID = 'news-brief-title'

function BriefSlide({ item, now, timeZone }: { item: BriefItem; now: Date; timeZone: string }) {
  const isToday =
    item.addedAt !== null && calendarDayKey(item.addedAt, timeZone) === calendarDayKey(now, timeZone)
  return (
    <li className="news-brief-slide">
      {item.addedAt ? (
        <time className="news-brief-time" dateTime={item.addedAt}>
          {isToday
            ? formatClockTime(item.addedAt, { timeZone })
            : formatListTime(item.addedAt, { timeZone, now })}
        </time>
      ) : null}
      <p className="news-brief-headline" dir="auto">
        {item.url ? <Link href={item.url}>{item.headline}</Link> : item.headline}
      </p>
    </li>
  )
}

/** Homepage «موجز الأخبار»: the latest brief as a timeline to swipe (ADR-0038). */
export function NewsBriefSection({
  brief,
  now,
  timeZone: siteZone,
}: {
  brief: PublicBrief
  now: Date
  timeZone?: string
}) {
  const timeZone = resolveTimeZone(siteZone)
  return (
    <section className="section-block news-brief" aria-labelledby={TITLE_ID}>
      <NewsBriefRail
        titleId={TITLE_ID}
        heading={
          <div className="news-brief-heading">
            <h2 id={TITLE_ID} className="news-brief-title">
              {BRIEF_TITLE}
            </h2>
            <p className="news-brief-meta">
              أهم الأخبار العاجلة، حُدّث{' '}
              <time dateTime={brief.createdAt}>
                {formatListTime(brief.createdAt, { timeZone, now })}
              </time>
            </p>
          </div>
        }
      >
        <ol className="news-brief-list">
          {brief.items.map((item) => (
            <BriefSlide key={item.id} item={item} now={now} timeZone={timeZone} />
          ))}
        </ol>
      </NewsBriefRail>
    </section>
  )
}
