/**
 * Arabic Gregorian date/number formatting (docs/06 section 7).
 * Western (Latin) digits everywhere, Gregorian calendar, SITE_TIMEZONE aware.
 */

export const AR_FORMAT_LOCALE = 'ar-u-ca-gregory-nu-latn'

// Building an Intl formatter is slow and pages format dozens of dates, so each
// combination is built once. The sets of locales and options are fixed in code.
const dateFormatters = new Map<string, Intl.DateTimeFormat>()

export function dateFormatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = dateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    dateFormatters.set(key, formatter)
  }
  return formatter
}

/** The newsroom is in Lebanon. The name also covers its summer and winter time. */
export const DEFAULT_TIME_ZONE = 'Asia/Beirut'

/**
 * SITE_TIMEZONE, or Lebanon when it was never chosen. Older installs wrote
 * "UTC" by themselves, so that value counts as not chosen; a site that really
 * wants UTC sets "Etc/UTC".
 */
export function siteTimeZone(value: string | undefined = process.env.SITE_TIMEZONE): string {
  const tz = value?.trim()
  return !tz || tz === 'UTC' ? DEFAULT_TIME_ZONE : tz
}

/** Validate the time zone; use Lebanon's when invalid instead of throwing. */
export function resolveTimeZone(input?: string): string {
  const tz = input?.trim() || siteTimeZone()
  try {
    dateFormatter('ar', { timeZone: tz })
    return tz
  } catch {
    console.warn(`[format] Invalid SITE_TIMEZONE "${tz}"; using ${DEFAULT_TIME_ZONE}.`)
    return DEFAULT_TIME_ZONE
  }
}

export function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function toIsoString(value: unknown): string | null {
  const date = toDate(value)
  return date ? date.toISOString() : null
}

/** Medium Gregorian date, e.g. ١٨ ديسمبر ٢٠٢٦ → with Latin digits: 18 ديسمبر 2026. */
export function formatDate(
  value: unknown,
  options: { timeZone?: string; withTime?: boolean } = {},
): string {
  const date = toDate(value)
  if (!date) return ''
  const timeZone = resolveTimeZone(options.timeZone)
  try {
    return dateFormatter(AR_FORMAT_LOCALE, {
      dateStyle: 'medium',
      ...(options.withTime ? { timeStyle: 'short' } : {}),
      timeZone,
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ')
  }
}

export function formatDateTime(value: unknown, timeZone?: string): string {
  return formatDate(value, { timeZone, withTime: true })
}

/** Calendar day in the given time zone, e.g. 2026-12-25; used to compare days. */
export function calendarDayKey(value: string | Date, timeZone: string): string {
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

function dayLabel(iso: string, timeZone: string, now: Date): string | null {
  const day = calendarDayKey(iso, timeZone)
  const today = calendarDayKey(now, timeZone)
  if (day === today) return 'اليوم'
  const dayBefore = new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000)
  return day === calendarDayKey(dayBefore, 'UTC') ? 'أمس' : null
}

/** Article page time: "اليوم 14:30", "أمس 14:30" or "18 ديسمبر 2026، 14:30". */
export function formatArticleTime(
  value: unknown,
  options: { timeZone?: string; now?: Date } = {},
): string {
  const iso = toIsoString(value)
  if (!iso) return ''
  const timeZone = resolveTimeZone(options.timeZone)
  const clock = formatClockTime(iso, { timeZone })
  const label = dayLabel(iso, timeZone, options.now ?? new Date())
  if (label) return `${label} ${clock}`
  const year = calendarDayKey(iso, timeZone).slice(0, 4)
  return `${formatDayMonth(iso, { timeZone })} ${year}، ${clock}`
}

/** Short list label: "اليوم 14:30", "أمس 14:30", "18 ديسمبر" or, for past years, "18 ديسمبر 2024". */
export function formatListTime(
  value: unknown,
  options: { timeZone?: string; now?: Date } = {},
): string {
  const iso = toIsoString(value)
  if (!iso) return ''
  const timeZone = resolveTimeZone(options.timeZone)
  const now = options.now ?? new Date()
  const label = dayLabel(iso, timeZone, now)
  if (label) return `${label} ${formatClockTime(iso, { timeZone })}`
  const year = calendarDayKey(iso, timeZone).slice(0, 4)
  const day = formatDayMonth(iso, { timeZone })
  return year === calendarDayKey(now, timeZone).slice(0, 4) ? day : `${day} ${year}`
}

/** "دقيقة واحدة" grammar: one, two, 3 to 10, and the rest. */
function countedUnit(n: number, [one, two, few, many]: [string, string, string, string]): string {
  if (n === 1) return one
  if (n === 2) return two
  return `${n} ${n <= 10 ? few : many}`
}

/** "الآن", "منذ 8 دقائق" or "منذ 3 ساعات"; '' from a day on, where a date is clearer. */
export function formatTimeAgo(value: unknown, now: Date = new Date()): string {
  const date = toDate(value)
  if (!date) return ''
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000)
  if (minutes < 1) return 'الآن'
  if (minutes < 60) {
    return `منذ ${countedUnit(minutes, ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'])}`
  }
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `منذ ${countedUnit(hours, ['ساعة', 'ساعتين', 'ساعات', 'ساعة'])}` : ''
}

/** Edits in the first minutes are usually typo fixes, not news. */
const UPDATE_NOTICE_MS = 10 * 60_000

/**
 * "آخر تحديث" value, or '' when it would only repeat the publish time. On the
 * publish day only the clock is shown because the day is already on the line.
 */
export function formatArticleUpdate(
  publishedAt: unknown,
  updatedAt: unknown,
  options: { timeZone?: string; now?: Date } = {},
): string {
  const published = toDate(publishedAt)
  const updated = toDate(updatedAt)
  if (!published || !updated) return ''
  if (updated.getTime() - published.getTime() < UPDATE_NOTICE_MS) return ''
  const timeZone = resolveTimeZone(options.timeZone)
  return calendarDayKey(published, timeZone) === calendarDayKey(updated, timeZone)
    ? formatClockTime(updated, { timeZone })
    : formatArticleTime(updated, options)
}

/** Compact day + month label for section cards, e.g. 18 ديسمبر. */
export function formatDayMonth(
  value: unknown,
  options: { timeZone?: string } = {},
): string {
  const date = toDate(value)
  if (!date) return ''
  const timeZone = resolveTimeZone(options.timeZone)
  try {
    return dateFormatter(AR_FORMAT_LOCALE, {
      day: 'numeric',
      month: 'long',
      timeZone,
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

/** Long Gregorian date with weekday for header/meta bars, e.g. 19 ديسمبر 2026. */
export function formatLongDate(
  value: unknown = new Date(),
  options: { timeZone?: string } = {},
): string {
  const date = toDate(value) ?? new Date()
  const timeZone = resolveTimeZone(options.timeZone)
  try {
    return dateFormatter(AR_FORMAT_LOCALE, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone,
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

/** 24-hour clock label for news tickers, e.g. 22:59. */
export function formatClockTime(
  value: unknown,
  options: { timeZone?: string } = {},
): string {
  const date = toDate(value)
  if (!date) return ''
  const timeZone = resolveTimeZone(options.timeZone)
  try {
    return dateFormatter(AR_FORMAT_LOCALE, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }).format(date)
  } catch {
    return date.toISOString().slice(11, 16)
  }
}

const plainNumber = new Intl.NumberFormat(AR_FORMAT_LOCALE)

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  try {
    return (options ? new Intl.NumberFormat(AR_FORMAT_LOCALE, options) : plainNumber).format(value)
  } catch {
    return String(value)
  }
}

/** Short Arabic count label for author works, e.g. "3 مقالات". */
export function formatArticleCount(count: number): string {
  const n = Math.max(0, Math.floor(count))
  if (n === 0) return 'لا مقالات'
  if (n === 1) return 'مقال واحد'
  if (n === 2) return 'مقالان'
  if (n <= 10) return `${formatNumber(n)} مقالات`
  return `${formatNumber(n)} مقالًا`
}

/** Human-friendly Arabic relative label for "آخر تحديث" decisions. */
export function minutesBetween(a: unknown, b: unknown): number {
  const da = toDate(a)
  const db = toDate(b)
  if (!da || !db) return 0
  return Math.abs(da.getTime() - db.getTime()) / 60000
}

/** Element IDs must not start with digits; build a safe heading id from arbitrary text. */
export function headingId(text: string, fallback: string): string {
  const cleaned = String(text || '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
  return cleaned ? `h-${cleaned.slice(0, 60)}` : `h-${fallback}`
}

/** Arabic reading-time pluralization (also used by ReadingTime component). */
export function readingTimeLabel(minutes: number): string {
  const n = Math.max(1, Math.round(minutes))
  if (n === 1) return 'قراءة في دقيقة واحدة'
  if (n === 2) return 'قراءة في دقيقتين'
  if (n >= 3 && n <= 10) return `قراءة في ${n} دقائق`
  return `قراءة في ${n} دقيقة`
}

/** Arabic pagination counter: عرض 1–10 من 25 */
export function formatResultRange(page: number, pageSize: number, total: number): string {
  if (total <= 0) return 'لا توجد نتائج'
  const start = (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)
  return `عرض ${formatNumber(start)}–${formatNumber(end)} من ${formatNumber(total)}`
}
