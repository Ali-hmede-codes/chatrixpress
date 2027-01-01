/** Story selection for the three-column homepage top. No story appears twice. */

type IdentifiedArticle = { id: string | number }

const MIDDLE_MIN = 3
/** Rows of the middle list before its large story. */
const MIDDLE_LARGE_AFTER = 4

/** Usual heights on a desktop, in pixels; they only balance the columns. */
const HEIGHT = {
  leadAndTitle: 494,
  middleRow: 127,
  middleLarge: 490,
  sideRow: 137,
  sideLarge: 292,
}

/** A side column opens with a large story, then repeats: 2 rows, large, 4 rows, large. */
export function isLargeSideStory(index: number): boolean {
  const position = index % 8
  return position === 0 || position === 3
}

/** The middle list shows one story large: the first with a picture after four rows. */
export function largeMiddleIndex(hasPicture: boolean[]): number {
  return hasPicture.findIndex((value, index) => index >= MIDDLE_LARGE_AFTER && value)
}

/** Stories a side column needs to end near the end of the middle column. */
export function sideColumnLength(middleCount: number): number {
  const hasLarge = middleCount > MIDDLE_LARGE_AFTER
  let left =
    HEIGHT.leadAndTitle +
    middleCount * HEIGHT.middleRow +
    (hasLarge ? HEIGHT.middleLarge - HEIGHT.middleRow : 0)
  let length = 0
  for (;;) {
    const next = isLargeSideStory(length) ? HEIGHT.sideLarge : HEIGHT.sideRow
    // Add a story only when at least half of it fits.
    if (left < next / 2) return length
    left -= next
    length += 1
  }
}

/** Newest articles to read so every column can be full, main story included. */
export function homepageColumnsPoolSize(middleLimit: number): number {
  return 1 + middleLimit + 2 * sideColumnLength(middleLimit)
}

/**
 * How many articles the middle list may take: up to the limit, but fewer on a
 * site with few articles, so the side columns can still be as long as the middle.
 */
export function middleArticleCount(available: number, limit: number): number {
  let count = Math.min(limit, MIDDLE_MIN)
  while (count < limit && count + 1 + 2 * sideColumnLength(count + 1) <= available) count += 1
  return count
}

/** The stories left over, newest first, dealt to the two sides in turn. */
export function selectSideColumns<T extends IdentifiedArticle>(
  articles: T[],
  usedIds: Iterable<string | number>,
  middleCount: number,
): { first: T[]; second: T[] } {
  const used = new Set(Array.from(usedIds, String))
  const first: T[] = []
  const second: T[] = []
  const max = 2 * sideColumnLength(middleCount)
  for (const article of articles) {
    if (first.length + second.length >= max) break
    const key = String(article.id)
    if (used.has(key)) continue
    used.add(key)
    ;(first.length > second.length ? second : first).push(article)
  }
  return { first, second }
}
