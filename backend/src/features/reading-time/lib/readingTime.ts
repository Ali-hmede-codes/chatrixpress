import { lexicalToPlainText } from '../../../lib/lexical'

/** Words per minute used for the editorial reading-time hint. */
export const WORDS_PER_MINUTE = 200

/** Count words in plain Arabic/Latin text (whitespace separated). */
export function countWords(text: string | null | undefined): number {
  const clean = String(text ?? '').trim()
  if (!clean) return 0
  return clean.split(/\s+/u).filter(Boolean).length
}

/** Reading time in whole minutes, minimum 1 (docs/22 section 4.3). */
export function calculateReadingTime(lexical: unknown): number {
  const words = countWords(lexicalToPlainText(lexical))
  if (words === 0) return 1
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}

/** Arabic reading-time line with correct dual/plural forms. */
export function formatReadingTime(minutesInput: number): string {
  const n = Math.max(1, Math.ceil(Number(minutesInput) || 1))
  if (n === 1) return 'قراءة في دقيقة واحدة'
  if (n === 2) return 'قراءة في دقيقتين'
  if (n >= 3 && n <= 10) return `قراءة في ${n} دقائق`
  return `قراءة في ${n} دقيقة`
}

export function getReadingTimeLine(lexical: unknown): string {
  return formatReadingTime(calculateReadingTime(lexical))
}
