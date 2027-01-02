'use client'

import { useEffect, useState } from 'react'

import { formatTimeAgo } from '@/lib/format'

const REFRESH_MS = 30_000

/**
 * «منذ 8 دقائق» that keeps counting while the page is open, also when the page
 * came from a cache. After a day it is `date`, or nothing when that is empty.
 */
export function TimeAgo({
  iso,
  initial,
  date,
  full,
  prefix,
  className,
}: {
  iso: string
  /** The label when the page was made; the first render must not differ from it. */
  initial: string
  date: string
  /** Full date and time, shown on mouse hover. */
  full: string
  prefix?: string
  className?: string
}) {
  const [label, setLabel] = useState(initial)

  useEffect(() => {
    const update = () => setLabel(formatTimeAgo(iso) || date)
    update()
    const timer = setInterval(update, REFRESH_MS)
    return () => clearInterval(timer)
  }, [iso, date])

  return label ? (
    <time dateTime={iso} title={full} className={className}>
      {prefix}
      {label}
    </time>
  ) : null
}
