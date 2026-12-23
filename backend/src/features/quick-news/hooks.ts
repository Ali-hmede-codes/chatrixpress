import type {
  GlobalAfterChangeHook,
  GlobalAfterReadHook,
  GlobalBeforeChangeHook,
} from 'payload'

import { purgeUrls } from '../../lib/cloudflare'
import {
  filterActiveQuickNewsRows,
  sortQuickNewsNewestFirst,
  stampQuickNewsAddedAt,
} from './lib'

type QuickNewsDoc = {
  items?: Array<Record<string, unknown>>
}

/** Read the persisted rows, including expired ones, for the cleanup task. */
export const SKIP_QUICK_NEWS_READ_FILTER = 'skipQuickNewsReadFilter'

/** Stamp new rows once, preserve existing timestamps, and prune expired rows. */
export const stampAndPruneQuickNews: GlobalBeforeChangeHook = ({
  data,
  originalDoc,
}) => {
  const next = data as QuickNewsDoc | null | undefined
  if (!next || !Array.isArray(next.items)) return data
  const now = new Date()
  const previous = Array.isArray((originalDoc as QuickNewsDoc | undefined)?.items)
    ? ((originalDoc as QuickNewsDoc).items as Array<Record<string, unknown>>)
    : []
  const stamped = stampQuickNewsAddedAt(
    next.items as Array<Record<string, unknown>>,
    previous,
    now,
  )
  return {
    ...(data as Record<string, unknown>),
    items: sortQuickNewsNewestFirst(filterActiveQuickNewsRows(stamped, now)),
  }
}

/** Never expose expired manual headlines to the site or the admin list. */
export const filterExpiredQuickNewsAfterRead: GlobalAfterReadHook = ({ doc, req }) => {
  if (req.context?.[SKIP_QUICK_NEWS_READ_FILTER] === true) return doc
  const current = doc as QuickNewsDoc | null | undefined
  if (!current || !Array.isArray(current.items)) return doc
  return {
    ...(doc as Record<string, unknown>),
    items: sortQuickNewsNewestFirst(
      filterActiveQuickNewsRows(
        current.items as Array<Record<string, unknown>>,
      ),
    ),
  }
}

/** Ticker and breaking headlines only affect the homepage. */
export const purgeQuickNewsHomepage: GlobalAfterChangeHook = async ({ doc }) => {
  try {
    await purgeUrls(new Set(['/']))
  } catch (error) {
    console.error('[quick-news] homepage purge failed after save.', error)
  }
  return doc
}
