/**
 * Meta-keywords parsing shared by the article SEO autofill hook and the
 * effective-SEO builder. Keywords are plain terms without a leading "#";
 * editors can enter them comma-, Arabic-comma-, semicolon- or newline-separated.
 */

const KEYWORD_SPLIT = /[,،;\n]+/u
const MAX_KEYWORDS = 20

function normalizeKeyword(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^#+/u, '')
    .trim()
}

export function parseSeoKeywords(value: unknown): string[] {
  const parts: string[] = []
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry === 'string') parts.push(...entry.split(KEYWORD_SPLIT))
    }
  } else if (typeof value === 'string') {
    parts.push(...value.split(KEYWORD_SPLIT))
  }

  const seen = new Set<string>()
  const out: string[] = []
  for (const part of parts) {
    const keyword = normalizeKeyword(part)
    if (!keyword) continue
    const key = keyword.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(keyword)
    if (out.length >= MAX_KEYWORDS) break
  }
  return out
}

export function formatSeoKeywords(keywords: readonly string[]): string {
  return parseSeoKeywords([...keywords]).join(', ')
}

export function sameSeoKeywordList(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false
  return a.every(
    (keyword, index) => keyword.toLowerCase() === b[index]?.toLowerCase(),
  )
}
