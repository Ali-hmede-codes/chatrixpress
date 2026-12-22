/**
 * Automatic, editable article SEO overrides.
 *
 * The SEO plugin fields remain the source of truth for meta title, description,
 * image and keywords. This helper fills them from the article on save and keeps
 * syncing only while the editor has not replaced them with a custom value. A
 * cleared field returns to automatic generation on the next save.
 */

import { SEO_DESCRIPTION_MAX } from './effective'
import { formatSeoKeywords, parseSeoKeywords, sameSeoKeywordList } from './keywords'
import { collapseWhitespace, truncateText } from './text'

type AnyRecord = Record<string, unknown>

export type AutoSeoMeta = {
  title: string
  description: string
  keywords: string
  image: string | number | null
}

export type AutoSeoSource = {
  title?: unknown
  excerpt?: unknown
  tagTitles?: readonly string[]
  coverImage?: unknown
}

export function autoSeoMetaForArticle(source: AutoSeoSource): AutoSeoMeta {
  return {
    title: collapseWhitespace(source.title),
    description: truncateText(source.excerpt, SEO_DESCRIPTION_MAX).text,
    keywords: formatSeoKeywords(source.tagTitles ?? []),
    image: relationIdOf(source.coverImage),
  }
}

type AutoSeoMergeInput = {
  operation: 'create' | 'update'
  previousMeta?: unknown
  incomingMeta?: unknown
  previousAuto: AutoSeoMeta
  currentAuto: AutoSeoMeta
}

function asRecord(value: unknown): AnyRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as AnyRecord) : {}
}

function owns(record: AnyRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function relationIdOf(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (Array.isArray(value)) return value.length > 0 ? relationIdOf(value[0]) : null
  if (value && typeof value === 'object') {
    const record = value as AnyRecord
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
  }
  return null
}

function sameId(a: string | number | null, b: string | number | null): boolean {
  return a === null || b === null ? a === b : String(a) === String(b)
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? collapseWhitespace(value) : ''
}

export function mergeAutoSeoMeta({
  operation,
  previousMeta,
  incomingMeta,
  previousAuto,
  currentAuto,
}: AutoSeoMergeInput): AnyRecord {
  const previous = asRecord(previousMeta)
  const incoming = asRecord(incomingMeta)
  const next: AnyRecord = { ...previous, ...incoming }

  const mergeText = (key: 'title' | 'description') => {
    const hasIncoming = owns(incoming, key)
    const incomingText = normalizeText(incoming[key])
    if (operation === 'create') {
      if (!hasIncoming || !incomingText) next[key] = currentAuto[key]
      return
    }

    const previousText = normalizeText(previous[key])
    const wasAuto =
      previousText === '' || previousText === normalizeText(previousAuto[key])
    if (hasIncoming) {
      if (incomingText !== previousText) {
        next[key] = incomingText || currentAuto[key]
      } else if (wasAuto) {
        next[key] = currentAuto[key]
      }
      return
    }
    if (wasAuto) next[key] = currentAuto[key]
  }

  mergeText('title')
  mergeText('description')

  const hasIncomingKeywords = owns(incoming, 'keywords')
  const incomingKeywords = parseSeoKeywords(incoming.keywords)
  if (operation === 'create') {
    next.keywords =
      incomingKeywords.length > 0
        ? formatSeoKeywords(incomingKeywords)
        : currentAuto.keywords
  } else {
    const previousKeywords = parseSeoKeywords(previous.keywords)
    const previousAutoKeywords = parseSeoKeywords(previousAuto.keywords)
    const wasAuto =
      previousKeywords.length === 0 ||
      sameSeoKeywordList(previousKeywords, previousAutoKeywords)
    if (hasIncomingKeywords) {
      if (!sameSeoKeywordList(incomingKeywords, previousKeywords)) {
        next.keywords =
          incomingKeywords.length > 0
            ? formatSeoKeywords(incomingKeywords)
            : currentAuto.keywords
      } else if (wasAuto) {
        next.keywords = currentAuto.keywords
      }
    } else if (wasAuto) {
      next.keywords = currentAuto.keywords
    }
  }

  const hasIncomingImage = owns(incoming, 'image')
  const incomingImage = relationIdOf(incoming.image)
  if (operation === 'create') {
    next.image = incomingImage ?? currentAuto.image
  } else {
    const previousImage = relationIdOf(previous.image)
    const previousAutoImage = relationIdOf(previousAuto.image)
    const wasAuto = previousImage === null || sameId(previousImage, previousAutoImage)
    if (hasIncomingImage) {
      if (!sameId(incomingImage, previousImage)) {
        next.image = incomingImage ?? currentAuto.image
      } else if (wasAuto) {
        next.image = currentAuto.image
      }
    } else if (wasAuto) {
      next.image = currentAuto.image
    }
  }

  return next
}
