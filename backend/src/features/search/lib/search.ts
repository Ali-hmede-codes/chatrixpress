/**
 * Arabic-first site search helpers (docs/08-arabic-search.md). Pure functions
 * shared by the /search page, /api/site-search handler and the test suite.
 */

import { MAX_QUERY_RAW_LENGTH, parsePageNumber, tokenizeQuery } from '../../../lib/arabic'

export const SEARCH_PAGE_SIZE = 10
export const SEARCH_PRIORITY_FEATURED = 10
export const SEARCH_PRIORITY_TRENDING = 5
export const SEARCH_PRIORITY_DEFAULT = 1

export type PrioritySource = {
  featured?: unknown
  trending?: unknown
  [key: string]: unknown
}

/**
 * Editorial search priority (docs/08 section 4): featured 10, else trending 5,
 * else 1. Never derived from view/like counters (none exist).
 */
export function priorityForArticle(doc: PrioritySource | null | undefined): number {
  if (doc?.featured) return SEARCH_PRIORITY_FEATURED
  if (doc?.trending) return SEARCH_PRIORITY_TRENDING
  return SEARCH_PRIORITY_DEFAULT
}

export type ParsedSearchQuery = {
  /** Trimmed query capped at 100 chars for display (React-escaped by the page). */
  raw: string
  /** Normalized, de-duplicated tokens (max 8, each max 40 chars). */
  tokens: string[]
}

function firstString(value: unknown): string {
  if (Array.isArray(value)) {
    const first = value.find((entry) => typeof entry === 'string')
    return typeof first === 'string' ? first : ''
  }
  return typeof value === 'string' ? value : ''
}

/** Parse a `q` search param: trim to 100 chars, normalize into tokens. */
export function parseSearchQuery(input: unknown): ParsedSearchQuery {
  const raw = firstString(input).trim().slice(0, MAX_QUERY_RAW_LENGTH)
  return { raw, tokens: tokenizeQuery(raw) }
}

/** Parse the `page` param for search; invalid values default to 1 (never 404). */
export function parseSearchPage(input: unknown): number {
  if (Array.isArray(input)) return parsePageNumber(input[0], 1)
  if (typeof input === 'number') {
    return Number.isFinite(input) && input >= 1 ? Math.trunc(input) : 1
  }
  return parsePageNumber(typeof input === 'string' ? input : undefined, 1)
}

const TOKEN_PATTERN = /^[\p{L}\p{N}]+$/u

/**
 * Build the Payload `where` clause for search docs: AND across tokens, OR
 * across the four normalized fields. Token order does not matter. Tokens are
 * plain normalized text (never SQL patterns); anything containing `%`, `_`,
 * wildcards or punctuation is dropped as defense in depth.
 */
export function buildSearchWhere(tokens: readonly string[]): Record<string, unknown> | null {
  const safeTokens: string[] = []
  for (const token of tokens) {
    if (typeof token !== 'string') continue
    const value = token.trim()
    if (!value || !TOKEN_PATTERN.test(value)) continue
    if (!safeTokens.includes(value)) safeTokens.push(value)
  }
  if (safeTokens.length === 0) return null
  return {
    and: safeTokens.map((token) => ({
      or: [
        { titleNorm: { like: token } },
        { excerptNorm: { like: token } },
        { contentNorm: { like: token } },
        { tagsNorm: { like: token } },
      ],
    })),
  }
}

/** Extract the related article id from a search doc's `doc` relationship value. */
export function searchDocArticleId(docRef: unknown): string | number | null {
  if (typeof docRef === 'string' || typeof docRef === 'number') return docRef
  if (docRef && typeof docRef === 'object') {
    const record = docRef as Record<string, unknown>
    if (typeof record.value === 'string' || typeof record.value === 'number') {
      return record.value
    }
    if (typeof record.id === 'string' || typeof record.id === 'number') {
      return record.id
    }
  }
  return null
}
