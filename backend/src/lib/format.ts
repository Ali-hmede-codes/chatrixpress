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

/** Validate SITE_TIMEZONE; fall back to UTC when invalid instead of throwing. */
export function resolveTimeZone(input: string | undefined = process.env.SITE_TIMEZONE): string {
  const tz = (input || 'UTC').trim() || 'UTC'
  try {
    dateFormatter('ar', { timeZone: tz })
    return tz
  } catch {
    console.warn(`[format] Invalid SITE_TIMEZONE "${tz}"; using UTC.`)
    return 'UTC'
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
