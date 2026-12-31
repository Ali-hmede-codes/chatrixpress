import type { Metadata } from 'next'

import { buildStoriesMetadata, StoriesPage } from '@/features/stories/render'

export const dynamic = 'force-dynamic'

export function generateMetadata(): Promise<Metadata> {
  return buildStoriesMetadata()
}

export default function StoriesIndexPage() {
  return <StoriesPage />
}
