import type { GlobalAfterChangeHook } from 'payload'

import { purgeEverything } from '../lib/cloudflare'
import { APIError } from 'payload'
import { isSafeNavUrl, isStrictHttpsUrl } from '../lib/validation'

/** Save hook for layout/brand globals: purge everything, never fail the save. */
export function purgeEverythingAfterSave(label: string): GlobalAfterChangeHook {
  return async ({ doc }) => {
    try {
      const result = await purgeEverything()
      if (!result.ok) console.error(`[globals] purgeEverything failed after ${label} save.`)
    } catch (error) {
      console.error(`[globals] purgeEverything failed after ${label} save.`, error)
    }
    return doc
  }
}

/** Validate one nav-style URL field value. */
export function validateNavUrl(value: unknown): true | string {
  if (value === null || value === undefined || value === '') return true
  return isSafeNavUrl(value)
    ? true
    : 'الرابط يجب أن يبدأ بـ / لمسار داخل الموقع أو https:// لرابط خارجي آمن.'
}

export function validateHttpsUrl(value: unknown): true | string {
  if (value === null || value === undefined || value === '') return true
  return isStrictHttpsUrl(value) ? true : 'الرابط يجب أن يكون https:// صالحًا دون بيانات دخول.'
}

export function assertHttpsIfPresent(value: unknown, label: string): void {
  if (value === null || value === undefined || value === '') return
  if (!isStrictHttpsUrl(value)) {
    throw new APIError(`${label} يجب أن يكون رابط https:// صالحًا.`, 400)
  }
}
