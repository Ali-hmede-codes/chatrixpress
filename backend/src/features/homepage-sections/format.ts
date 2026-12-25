import {
  dateFormatter,
  formatClockTime,
  formatDayMonth,
  resolveTimeZone,
  toIsoString,
} from '../../lib/format'

function calendarDayKey(
  value: string | Date,
  timeZone: string,
): string {
  const date = value instanceof Date ? value : new Date(value)
  try {
    return dateFormatter('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }).format(date)
  } catch {
    return String(date).slice(0, 10)
  }
}

/**
 * Section card timestamp: "اليوم 11:58" for today's stories, otherwise the
 * compact day/month label. Uses the same Gregorian/Latin-digit locale as the
 * rest of the public site.
 */
export function formatSectionWhen(
  value: unknown,
  timeZone?: string,
  now: Date = new Date(),
): string {
  const iso = toIsoString(value)
  if (!iso) return ''
  const tz = resolveTimeZone(timeZone)
  if (calendarDayKey(iso, tz) === calendarDayKey(now, tz)) {
    return `اليوم ${formatClockTime(iso, { timeZone: tz })}`
  }
  return formatDayMonth(iso, { timeZone: tz })
}
