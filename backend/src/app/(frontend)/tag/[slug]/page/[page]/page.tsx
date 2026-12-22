import type { Metadata } from 'next'

import {
  buildTagHubMetadata,
  TagHubPage,
} from '@/features/tag-pages/render'
import { decodeRouteSegment } from '@/lib/route-redirect'

export const dynamic = 'force-dynamic'

type TagPageRouteParams = { slug: string; page: string }

export async function generateMetadata({
  params,
}: {
  params: Promise<TagPageRouteParams>
}): Promise<Metadata> {
  const { slug, page } = await params
  return buildTagHubMetadata(slug, page)
}

/** Tag hub page N≥2 `/tag/{slug}/page/{N}`; `/page/1` 308s to page 1. */
export default async function TagHubPagedPage({
  params,
}: {
  params: Promise<TagPageRouteParams>
}) {
  const { slug, page } = await params
  const decodedSlug = decodeRouteSegment(slug) ?? slug
  return (
    <TagHubPage
      rawSlug={slug}
      rawPage={page}
      lookupPath={`/tag/${encodeURIComponent(decodedSlug)}/page/${encodeURIComponent(page)}`}
    />
  )
}
