import { calendarDayKey, dateFormatter } from '../../../lib/format'

/**
 * Brief times are fixed clock times in the site's time zone (every 4 hours is
 * 00:00, 04:00, 08:00 and so on), so a restart or a manual refresh never moves
 * them. The longest interval is 12 hours: breaking news is deleted after 24, and
 * the difference keeps every item safe even if the server was down for hours.
 */
export const BRIEF_INTERVALS = [1, 2, 3, 4, 6, 8, 12] as const
export const BRIEF_INTERVAL_DEFAULT = 4

const INTERVAL_LABELS: Record<(typeof BRIEF_INTERVALS)[number], string> = {
  1: 'كل ساعة',
  2: 'كل ساعتين',
  3: 'كل 3 ساعات',
  4: 'كل 4 ساعات',
  6: 'كل 6 ساعات',
  8: 'كل 8 ساعات',
  12: 'كل 12 ساعة',
}

export const BRIEF_INTERVAL_OPTIONS = BRIEF_INTERVALS.map((hours) => ({
  value: String(hours),
  label: INTERVAL_LABELS[hours],
}))

export function normalizeBriefInterval(value: unknown): number {
  const hours = Number(value)
  return (BRIEF_INTERVALS as readonly number[]).includes(hours) ? hours : BRIEF_INTERVAL_DEFAULT
}

/** Names the period of the day that contains `date`. */
export function briefPeriodKey(date: Date, intervalHours: number, timeZone: string): string {
  const hour = Number(
    dateFormatter('en-US', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(date),
  )
  return `${calendarDayKey(date, timeZone)}/${Math.floor(hour / intervalHours)}`
}

/**
 * A period gets one check. Saving the settings also uses up the current period:
 * otherwise a new interval would make the last brief look old, and every save
 * of it would build and send a brief within minutes.
 */
export function isBriefDue(
  lastRunAt: Date | null,
  settingsSavedAt: Date | null,
  now: Date,
  intervalHours: number,
  timeZone: string,
): boolean {
  const current = briefPeriodKey(now, intervalHours, timeZone)
  return [lastRunAt, settingsSavedAt].every(
    (date) => !date || briefPeriodKey(date, intervalHours, timeZone) !== current,
  )
}

const QUARTER_HOUR_MS = 15 * 60_000

/** Start of the next period. Steps by quarter hours, which every time zone fits. */
export function nextBriefAt(now: Date, intervalHours: number, timeZone: string): Date {
  const current = briefPeriodKey(now, intervalHours, timeZone)
  let time = Math.floor(now.getTime() / QUARTER_HOUR_MS) * QUARTER_HOUR_MS
  do time += QUARTER_HOUR_MS
  while (briefPeriodKey(new Date(time), intervalHours, timeZone) === current)
  return new Date(time)
}
