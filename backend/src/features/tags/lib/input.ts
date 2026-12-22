import { cleanTagTitle, tagKeyFromTitle } from './key'

const DELIMITERS = /[\n\r,،;؛]+/gu
const ONLY_HASHTAGS = /^(?:\s*#[^\s#]+\s*)+$/u
const HASHTAG_TOKEN = /#[^\s#]+/gu

/**
 * Turn a free-form hashtag input into tag titles. Commas (Arabic or Latin),
 * semicolons and newlines separate tags; a line made only of `#tag` tokens
 * splits on spaces. Anything else is kept as one title so multi-word Arabic
 * tags such as «الشرق الأوسط» stay intact.
 */
export function parseHashtagInput(raw: unknown): string[] {
  if (typeof raw !== 'string') return []
  const out: string[] = []
  const seen = new Set<string>()

  for (const part of raw.replace(DELIMITERS, '\n').split('\n')) {
    const line = part.trim()
    if (!line) continue
    const candidates = ONLY_HASHTAGS.test(line)
      ? (line.match(HASHTAG_TOKEN) ?? []).map((token) => cleanTagTitle(token))
      : [cleanTagTitle(line)]

    for (const candidate of candidates) {
      if (!candidate) continue
      const key = tagKeyFromTitle(candidate)
      if (!key || seen.has(key)) continue
      seen.add(key)
      out.push(candidate)
    }
  }

  return out
}
