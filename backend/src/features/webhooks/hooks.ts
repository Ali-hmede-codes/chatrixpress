import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  GlobalAfterChangeHook,
  PayloadRequest,
} from 'payload'

import { addedBreakingItems, shouldAnnounceArticle, timeOf } from './lib/events'
import { announce } from './queue'

type AnyRecord = Record<string, unknown>

const LIVE_BEFORE_SAVE = 'webhookLiveArticles'

function liveArticles(req: PayloadRequest): Record<string, unknown> {
  const context = req.context as Record<string, Record<string, unknown> | undefined>
  return (context[LIVE_BEFORE_SAVE] ??= {})
}

/**
 * Remember the live row before a publish overwrites it. `previousDoc` cannot be
 * used: for a published article with pending edits it is the draft version, so
 * publishing the edits would look like a brand-new article.
 */
export const rememberLiveArticle: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  const id = (originalDoc as AnyRecord | undefined)?.id as string | number | undefined
  const status = data?._status ?? (originalDoc as AnyRecord | undefined)?._status
  if (operation !== 'update' || id === undefined || status !== 'published') return data
  const live = await req.payload.findByID({
    collection: 'articles',
    id,
    draft: false,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
    req,
  })
  liveArticles(req)[String(id)] = live
  return data
}

/** Send `article.published` the first time readers can see an article. */
export const announceArticle: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  const saved = doc as AnyRecord
  const before = operation === 'update' ? liveArticles(req)[String(saved.id)] : null
  if (!shouldAnnounceArticle(before, saved)) return doc
  try {
    await announce({
      req,
      event: 'article.published',
      sourceId: String(saved.id),
      title: String(saved.title ?? ''),
      // A future date keeps the article hidden, so the message waits with it.
      runAt: new Date(timeOf(saved.publishedAt) ?? Date.now()),
    })
  } catch (error) {
    console.error('[webhooks] could not queue a published article.', error)
  }
  return doc
}

/** Send `breaking_news.created` for each headline this save added. */
export const announceBreakingNews: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const added = addedBreakingItems(
    (previousDoc as AnyRecord | undefined)?.items,
    (doc as AnyRecord | undefined)?.items,
  )
  try {
    for (const item of added) {
      await announce({
        req,
        event: 'breaking_news.created',
        sourceId: String(item.id),
        title: String(item.headline),
      })
    }
  } catch (error) {
    console.error('[webhooks] could not queue breaking news.', error)
  }
  return doc
}
