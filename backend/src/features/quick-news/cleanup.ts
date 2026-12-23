import type { PayloadRequest } from 'payload'

import {
  filterActiveQuickNewsRows,
} from './lib'
import { SKIP_QUICK_NEWS_READ_FILTER } from './hooks'

/**
 * Scheduled maintenance: remove rows that are at least 24 hours old from the
 * stored breaking-news global. The public list already hides expired rows
 * immediately on read; this task also removes the stale database rows without
 * waiting for an admin to press Save.
 */
export const pruneExpiredBreakingNews = async ({
  req,
}: {
  req: PayloadRequest
}): Promise<{ output: { removed: number } }> => {
  const context = req.context as Record<string, unknown>
  const previousFlag = context[SKIP_QUICK_NEWS_READ_FILTER]
  context[SKIP_QUICK_NEWS_READ_FILTER] = true

  try {
    const doc = await req.payload.findGlobal({
      slug: 'breaking-news',
      depth: 0,
      overrideAccess: true,
      req,
    })
    const items = Array.isArray(doc?.items)
      ? (doc.items as Array<Record<string, unknown>>)
      : []
    const active = filterActiveQuickNewsRows(items, new Date())
    const removed = items.length - active.length
    if (removed > 0) {
      await req.payload.updateGlobal({
        slug: 'breaking-news',
        data: { items: active } as never,
        depth: 0,
        overrideAccess: true,
        req,
      })
    }
    return { output: { removed } }
  } finally {
    // Local API calls replace req.context with a shallow copy; clear the flag
    // from the current context object so it cannot leak into later request work.
    const currentContext = req.context as Record<string, unknown>
    if (previousFlag === undefined) {
      delete currentContext[SKIP_QUICK_NEWS_READ_FILTER]
    } else {
      currentContext[SKIP_QUICK_NEWS_READ_FILTER] = previousFlag
    }
  }
}
