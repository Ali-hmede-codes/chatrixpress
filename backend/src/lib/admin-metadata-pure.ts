import type { Metadata } from 'next'

import { adminBrand } from '../components/admin/brand'

function replaceBrand<T>(value: T, siteName: string): T {
  if (typeof value === 'string') {
    return value.split(adminBrand.name).join(siteName) as T
  }
  if (value && typeof value === 'object') {
    const record = { ...(value as Record<string, unknown>) }
    for (const key of ['absolute', 'default', 'template']) {
      if (typeof record[key] === 'string') {
        record[key] = (record[key] as string).split(adminBrand.name).join(siteName)
      }
    }
    return record as T
  }
  return value
}

/**
 * Payload builds admin metadata with the static `admin.meta.titleSuffix`.
 * Replace that fallback brand with the current `site-settings.siteName` so the
 * browser title follows the name edited in admin.
 */
export function localizeAdminMetadata(metadata: Metadata, siteName: string): Metadata {
  const name = siteName.trim() || adminBrand.name
  const next: Metadata = {
    ...metadata,
    title: replaceBrand(metadata.title, name),
  }
  if (metadata.openGraph) {
    next.openGraph = {
      ...metadata.openGraph,
      siteName: name,
      title: replaceBrand(metadata.openGraph.title, name),
    }
  }
  if (metadata.twitter) {
    next.twitter = {
      ...metadata.twitter,
      title: replaceBrand(metadata.twitter.title, name),
    }
  }
  return next
}
