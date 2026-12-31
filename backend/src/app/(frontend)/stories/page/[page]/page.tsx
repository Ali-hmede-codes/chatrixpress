import type { Metadata } from 'next'

import { buildStoriesMetadata, StoriesPage } from '@/features/stories/render'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ page: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return buildStoriesMetadata((await params).page)
}

/** Page N≥2; `/stories/page/1` redirects to `/stories`. */
export default async function StoriesPagedPage({ params }: Props) {
  return <StoriesPage rawPage={(await params).page} />
}
