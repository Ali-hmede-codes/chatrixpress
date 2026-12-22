import { calculateReadingTime, formatReadingTime } from '../lib/readingTime'

/** "قراءة في N دقائق" line gated by the readingTime feature flag. */
export function ReadingTime({ content }: { content: unknown }) {
  const minutes = calculateReadingTime(content)
  return <span>{formatReadingTime(minutes)}</span>
}
