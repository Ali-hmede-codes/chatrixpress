/**
 * The JSON sent to receivers (docs/25-webhooks.md section 3). This is a public
 * contract: add keys freely, but never rename or remove one.
 */

import { BRIEF_TITLE, readBriefItems } from '../../news-brief/lib/brief'
import { isBreakingQuickNews, quickNewsMedia } from '../../quick-news/lib'
import { absoluteMediaUrl, absoluteUrl, articleShortPath, type MediaLike } from '../../../lib/urls'

export type WebhookEventType =
  | 'breaking_news.created'
  | 'article.published'
  | 'news_brief.created'

export type WebhookEvent = {
  id: string
  type: WebhookEventType
  test: boolean
  createdAt: string
  site: { name: string; url: string }
  /** Ready-to-send message, so a WhatsApp sender needs no formatting. */
  text: string
  data: Record<string, unknown> & { id: string; title: string; url: string | null }
}

type AnyRecord = Record<string, unknown>
type EventContent = Pick<WebhookEvent, 'type' | 'text' | 'data'>

/** News older than this is not "new": covers imports and republished articles. */
export const ARTICLE_MAX_AGE_MS = 24 * 60 * 60 * 1000

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function record(value: unknown): AnyRecord | null {
  return value && typeof value === 'object' ? (value as AnyRecord) : null
}

export function timeOf(value: unknown): number | null {
  if (!value) return null
  const time = new Date(value as string | number | Date).getTime()
  return Number.isFinite(time) ? time : null
}

function breakingTitle(title: string): string {
  return title.startsWith('عاجل') ? title : `عاجل: ${title}`
}

function message(parts: Array<string | null>): string {
  return parts.filter(Boolean).join('\n\n')
}

/** Expects an article read as an anonymous visitor with depth 1. */
export function articleEvent(article: AnyRecord): EventContent {
  const title = text(article.title)
  const excerpt = text(article.excerpt)
  const breaking = article.breaking === true
  const url = absoluteUrl(articleShortPath(article.id as string | number))
  const category = record(article.category)
  const cover = record(article.coverImage)
  const tags = Array.isArray(article.tags) ? article.tags : []
  return {
    type: 'article.published',
    text: message([breaking ? breakingTitle(title) : title, excerpt, url]),
    data: {
      id: String(article.id),
      title,
      url,
      excerpt: excerpt || null,
      imageUrl: cover ? absoluteMediaUrl(cover as MediaLike, 'og') : null,
      breaking,
      category: category ? { id: String(category.id), title: text(category.title) } : null,
      tags: tags.map((tag) => text(record(tag)?.title)).filter(Boolean),
      author: text(article.authorName) || null,
      publishedAt: article.publishedAt ?? null,
    },
  }
}

type MediaData = {
  mediaType: 'text' | 'image' | 'video'
  /** A file the receiver can download; null for text and YouTube/Vimeo links. */
  mediaUrl: string | null
  mediaMimeType: string | null
  /** Bytes, when known. */
  mediaSize: number | null
}

function fileSize(value: unknown): number | null {
  return typeof value === 'number' && value > 0 ? value : null
}

function mediaData(item: AnyRecord): MediaData {
  const media = quickNewsMedia(item)
  if (!media) return { mediaType: 'text', mediaUrl: null, mediaMimeType: null, mediaSize: null }
  if (media.type === 'video') {
    const { sourceUrl, mimeType } = media.video
    return {
      mediaType: 'video',
      mediaUrl: sourceUrl ? absoluteUrl(sourceUrl) : null,
      mediaMimeType: mimeType,
      mediaSize: media.linked ? null : fileSize(record(item.video)?.filesize),
    }
  }
  // The uncropped 1400px copy is lighter to send; small images only have the original.
  const image = media.image as AnyRecord
  const large = record(record(image.sizes)?.large)
  const file = large?.url ? large : image
  return {
    mediaType: 'image',
    mediaUrl: absoluteMediaUrl(file as MediaLike),
    mediaMimeType: text(file.mimeType) || null,
    mediaSize: fileSize(file.filesize),
  }
}

/** Expects a row read as an anonymous visitor with depth 1. */
export function breakingNewsEvent(item: AnyRecord): EventContent {
  const title = text(item.headline)
  const link = text(item.url)
  const url = link ? absoluteUrl(link) : null
  const breaking = isBreakingQuickNews(item)
  return {
    type: 'breaking_news.created',
    text: message([breaking ? breakingTitle(title) : title, url]),
    data: {
      id: String(item.id),
      title,
      url,
      breaking,
      ...mediaData(item),
      publishedAt: item.addedAt ?? null,
    },
  }
}

/** Expects a brief read as an anonymous visitor. */
export function newsBriefEvent(brief: AnyRecord): EventContent {
  const items = readBriefItems(brief.items).map((item) => ({
    id: item.id,
    title: item.headline,
    url: item.url ? absoluteUrl(item.url) : null,
    publishedAt: item.addedAt,
  }))
  return {
    type: 'news_brief.created',
    text: message([
      BRIEF_TITLE,
      ...items.map((item) => `• ${item.title}${item.url ? `\n${item.url}` : ''}`),
    ]),
    data: {
      id: String(brief.id),
      title: BRIEF_TITLE,
      url: absoluteUrl('/'),
      items,
      publishedAt: brief.createdAt ?? null,
    },
  }
}

export function sampleEvent(): EventContent {
  return breakingNewsEvent({
    id: 'test',
    headline: 'هذه رسالة تجربة من الموقع',
    url: '/',
    addedAt: new Date().toISOString(),
  })
}

export function eventBody(args: {
  messageId: string
  siteName: string
  content: EventContent
  createdAt: string
  test?: boolean
}): string {
  const event: WebhookEvent = {
    id: args.messageId,
    type: args.content.type,
    test: args.test === true,
    createdAt: args.createdAt,
    site: { name: args.siteName, url: absoluteUrl('/') },
    text: args.content.text,
    data: args.content.data,
  }
  return JSON.stringify(event)
}

/** Breaking rows that are in `next` but were not saved before. */
export function addedBreakingItems(previous: unknown, next: unknown): AnyRecord[] {
  const known = new Set(
    (Array.isArray(previous) ? previous : []).map((item) => String(record(item)?.id)),
  )
  return (Array.isArray(next) ? next : []).flatMap((item) => {
    const row = record(item)
    return row?.id && text(row.headline) && !known.has(String(row.id)) ? [row] : []
  })
}

/** Whether readers can see an article with this status and date. */
export function isPublicArticle(article: unknown, now: number = Date.now()): boolean {
  const doc = record(article)
  const time = timeOf(doc?.publishedAt)
  return doc?._status === 'published' && time !== null && time <= now
}

/**
 * Whether a save should announce the article. `before` is the live row as it
 * was before the save, `after` the saved document.
 */
export function shouldAnnounceArticle(
  before: unknown,
  after: unknown,
  now: number = Date.now(),
): boolean {
  const doc = record(after)
  const time = timeOf(doc?.publishedAt)
  if (doc?._status !== 'published' || time === null) return false
  if (time < now - ARTICLE_MAX_AGE_MS) return false
  return !(isPublicArticle(before, now) && time <= now)
}
