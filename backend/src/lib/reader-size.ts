/**
 * Reader text size for the article body. The choice lives only in the reader's
 * browser (localStorage) and is applied as `data-reader-size` on <html>, so
 * every reader still gets the same cached HTML.
 */

export const READER_SIZE_KEY = 'reader-text-size'

/** Percent of the normal text size. globals.css has one rule per non-default step. */
export const READER_SIZES = [90, 100, 115, 130, 150] as const

export const READER_SIZE_DEFAULT = 100

export function parseReaderSize(value: unknown): number {
  const size = Number(value)
  return (READER_SIZES as readonly number[]).includes(size) ? size : READER_SIZE_DEFAULT
}

/** Next smaller (-1) or larger (1) step; stays put at either end. */
export function stepReaderSize(size: number, direction: -1 | 1): number {
  const index = (READER_SIZES as readonly number[]).indexOf(parseReaderSize(size))
  return READER_SIZES[Math.min(READER_SIZES.length - 1, Math.max(0, index + direction))]
}

/** Runs before the first paint so a saved size never makes the text jump. */
export const READER_SIZE_SCRIPT = `try{var s=localStorage.getItem(${JSON.stringify(
  READER_SIZE_KEY,
)});if(${JSON.stringify(
  READER_SIZES.filter((size) => size !== READER_SIZE_DEFAULT).map(String),
)}.indexOf(s)>-1)document.documentElement.setAttribute('data-reader-size',s)}catch(e){}`
