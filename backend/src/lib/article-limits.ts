/**
 * Longest text allowed in each article box, in characters. The editor shows
 * these under every box and publishing is refused above them; drafts may be
 * saved over the limit so no writing is lost.
 */
export const ARTICLE_TEXT_LIMITS = {
  title: 60,
  excerpt: 200,
  slug: 100,
  coverCaption: 300,
  videoUrl: 500,
  videoTitle: 160,
} as const

export type LimitedArticleField = keyof typeof ARTICLE_TEXT_LIMITS

export const ARTICLE_LIMIT_LABELS: Record<LimitedArticleField, string> = {
  title: 'العنوان',
  excerpt: 'الملخص',
  slug: 'الرابط المختصر',
  coverCaption: 'تعليق صورة الغلاف',
  videoUrl: 'رابط الفيديو',
  videoTitle: 'عنوان الفيديو',
}

/** Arabic counted noun: حرف واحد، حرفين، 3 أحرف، 11 حرفًا، 100 حرف. */
export function arabicCharacters(count: number): string {
  if (count === 1) return 'حرف واحد'
  if (count === 2) return 'حرفين'
  const rest = count % 100
  if (rest >= 3 && rest <= 10) return `${count} أحرف`
  if (rest >= 11) return `${count} حرفًا`
  return `${count} حرف`
}

export type TextLimitState = {
  length: number
  /** Characters above the limit; 0 when the text fits. */
  over: number
  /** The part of the text that does not fit. */
  excess: string
}

/** Counts whole characters, so an emoji is one and not two. */
export function measureText(value: unknown, max: number): TextLimitState {
  const chars = typeof value === 'string' ? Array.from(value) : []
  return {
    length: chars.length,
    over: Math.max(0, chars.length - max),
    excess: chars.slice(max).join(''),
  }
}

export function textLimitMessage(over: number, max: number): string {
  return `النص أطول من الحد الأقصى (${arabicCharacters(max)}). احذف ${arabicCharacters(over)}.`
}

type AnyRecord = Record<string, unknown>

/**
 * Boxes that are too long to publish. Text that is already live and has not
 * been touched is accepted, so articles published before these limits can
 * still be edited, featured or updated in bulk.
 */
export function findTextLimitErrors(
  data: AnyRecord,
  original: AnyRecord,
): { path: LimitedArticleField; label: string; message: string }[] {
  const alreadyLive = original._status === 'published'
  return (Object.keys(ARTICLE_TEXT_LIMITS) as LimitedArticleField[]).flatMap((path) => {
    const value = data[path] !== undefined ? data[path] : original[path]
    if (alreadyLive && value === original[path]) return []
    const max = ARTICLE_TEXT_LIMITS[path]
    const { over } = measureText(value, max)
    if (over === 0) return []
    return [{ path, label: ARTICLE_LIMIT_LABELS[path], message: textLimitMessage(over, max) }]
  })
}
