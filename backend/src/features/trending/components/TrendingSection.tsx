import { SectionHeader } from '@/components/SectionHeader'
import { TrendingIcon } from '@/components/icons'
import type { AnyDoc } from '@/lib/public'
import { TrendingFeature } from './TrendingList'

/**
 * Homepage "رائج الآن" section (docs/22 2.3): the first story as a large image
 * and the next four as numbered rows, with a "المزيد" link only when the
 * trendingPage flag is on. Never computed from views/likes.
 */
export function TrendingSection({
  items,
  showMoreHref,
  timeZone,
}: {
  items: AnyDoc[]
  showMoreHref: string | null
  timeZone?: string
}) {
  if (items.length === 0) return null
  return (
    <section className="trending-panel" aria-labelledby="homepage-trending-heading">
      <SectionHeader
        id="homepage-trending-heading"
        title="رائج الآن"
        icon={<TrendingIcon />}
        href={showMoreHref ?? undefined}
      />
      <TrendingFeature items={items} timeZone={timeZone} />
    </section>
  )
}
