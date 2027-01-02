import {
  formatArticleTime,
  formatListTime,
  formatTimeAgo,
  toIsoString,
} from '@/lib/format'
import { TimeAgo } from './TimeAgo'

/** Time of a headline: «منذ 8 دقائق» for a day, then its date. */
export function NewsTime({
  value,
  timeZone,
  prefix,
  className,
  recentOnly = false,
}: {
  value: unknown
  timeZone?: string
  prefix?: string
  className?: string
  /** Show nothing once it is older than a day. */
  recentOnly?: boolean
}) {
  const iso = toIsoString(value)
  if (!iso) return null
  const date = recentOnly ? '' : formatListTime(iso, { timeZone })
  return (
    <TimeAgo
      iso={iso}
      initial={formatTimeAgo(iso) || date}
      date={date}
      full={formatArticleTime(iso, { timeZone })}
      prefix={prefix}
      className={className}
    />
  )
}

/** Dot in a beating ring: this is live. */
export function LiveDot() {
  return <span className="live-dot" aria-hidden="true" />
}
