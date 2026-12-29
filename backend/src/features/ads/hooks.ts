import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { purgeEverything } from '../../lib/cloudflare'

/** An ad can be on every article page, so any change purges everything. Never fails the save. */
async function purgeAdPages() {
  try {
    const result = await purgeEverything()
    if (!result.ok) console.error('[ads] purgeEverything failed after an ad change.')
  } catch (error) {
    console.error('[ads] purgeEverything failed after an ad change.', error)
  }
}

export const purgeAfterAdChange: CollectionAfterChangeHook = async ({ doc }) => {
  await purgeAdPages()
  return doc
}

export const purgeAfterAdDelete: CollectionAfterDeleteHook = async ({ doc }) => {
  await purgeAdPages()
  return doc
}
