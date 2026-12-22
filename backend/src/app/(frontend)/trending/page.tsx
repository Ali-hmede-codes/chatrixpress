import type { Metadata } from 'next'

import { buildTrendingMetadata, TrendingPage } from '@/features/trending/render'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return buildTrendingMetadata()
}

/** Editorial "رائج الآن" page 1 `/trending` (docs/22 section 2.4). */
export default async function TrendingIndexPage() {
  return <TrendingPage />
}
