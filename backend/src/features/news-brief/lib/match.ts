import { normalizeArabic } from '../../../lib/arabic'

/**
 * Word matching for the news brief (ADR-0038). Text is normalized like the site
 * search (alef forms, taa marbuta, diacritics, tatweel, digits) and compared
 * word by word, so «قطر» never matches «قطرة». Because Arabic joins small words
 * to the next one, a word also matches with و، ف، ب، ك، ل and «ال» before it,
 * and words of four letters or more with common plural and nisba endings.
 */

const ARTICLE = 'ال'
const ENDINGS = 'ات|ان|ين|ون|ي|يه|يين|يون|يات|ها|هم'
/** «غارة»: the last letter becomes ت or disappears before an ending. */
const FEMININE_ENDINGS = 'ه|ات|تان|تين|تها|تهم'

/** Normalized words have letters and digits only, so nothing needs escaping. */
function wordPattern(word: string): string {
  const hasArticle = word.startsWith(ARTICLE) && word.length >= 4
  const core = hasArticle ? word.slice(ARTICLE.length) : word

  let forms = core
  if (core.length >= 4) {
    forms = core.endsWith('ه')
      ? `${core.slice(0, -1)}(?:${FEMININE_ENDINGS})`
      : `${core}(?:${ENDINGS})?`
  }

  // One joined letter before a very short word is usually part of another word.
  if (core.length < 3) return `و?${hasArticle ? ARTICLE : `(?:${ARTICLE})?`}${forms}`
  // «ل» and «ال» join as «لل»: للجيش.
  return hasArticle
    ? `[وف]?(?:[بكل]?${ARTICLE}|لل)${forms}`
    : `[وف]?(?:[بكل]?(?:${ARTICLE})?|لل)${forms}`
}

/** False for entries such as «!!» that could never match anything. */
export function isUsableWord(value: unknown): value is string {
  return typeof value === 'string' && normalizeArabic(value) !== ''
}

/** Test headlines against the admin's words. No words means every headline matches. */
export function createWordMatcher(words: unknown): (headline: string) => boolean {
  const patterns = (Array.isArray(words) ? words : [])
    .filter(isUsableWord)
    .map((phrase) => normalizeArabic(phrase).split(' ').map(wordPattern).join(' '))
  if (patterns.length === 0) return () => true
  const expression = new RegExp(`(?:^| )(?:${patterns.join('|')})(?: |$)`, 'u')
  return (headline) => expression.test(normalizeArabic(headline))
}
