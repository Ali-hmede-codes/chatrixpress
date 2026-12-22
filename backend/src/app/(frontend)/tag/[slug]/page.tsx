import type { Metadata } from 'next'

import {
  buildTagHubMetadata,
  TagHubPage,
} from '@/features/tag-pages/render'
import { decodeRouteSegment } from '@/lib/route-redirect'

export const dynamic = 'force-dynamic'

type TagRouteParams = { slug: string }

export async function generateMetadata({
  params,
}: {
  params: Promise<TagRouteParams>
}): Promise<Metadata> {
  const { slug } = await params
  return buildTagHubMetadata(slug)
}

/** Tag hub page 1 `/tag/{slug}` (docs/20 section 5.2, docs/06 4.5). */
export default async function TagHubIndexPage({
  params,
}: {
  params: Promise<TagRouteParams>
}) {
  const { slug } = await params
  const decodedSlug = decodeRouteSegment(slug) ?? slug
  return (
    <TagHubPage
      rawSlug={slug}
      lookupPath={`/tag/${encodeURIComponent(decodedSlug)}`}
    />
  )
}
