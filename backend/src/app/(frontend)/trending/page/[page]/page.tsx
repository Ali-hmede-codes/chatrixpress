import type { Metadata } from 'next'

import { buildTrendingMetadata, TrendingPage } from '@/features/trending/render'

export const dynamic = 'force-dynamic'

type TrendingPageParams = { page: string }

export async function generateMetadata({
  params,
}: {
  params: Promise<TrendingPageParams>
}): Promise<Metadata> {
  const { page } = await params
  return buildTrendingMetadata(page)
}

/** Editorial "رائج الآن" page N≥2; `/trending/page/1` 308s to `/trending`. */
export default async function TrendingPagedPage({
  params,
}: {
  params: Promise<TrendingPageParams>
}) {
  const { page } = await params
  return <TrendingPage rawPage={page} />
}
