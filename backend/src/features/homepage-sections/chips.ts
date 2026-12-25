import type { HomepageSectionChip } from './components/types'
import type { HomepageSectionLayoutKey } from './layouts'

export type SectionChildChip = {
  label: string
  href: string
  categoryId: string
}

const FALLBACK_CHIP_LABELS: Partial<Record<HomepageSectionLayoutKey, string>> = {
  videoMosaic: 'كل الفيديوهات',
  podcastCarousel: 'كل البودكاست',
}

/**
 * Build a shared chip row for category sections. The main category is always
 * shown when the row exists; immediate child categories are optional. The
 * video and podcast designs keep their "all" link when no child chips show.
 */
export function buildHomepageSectionChips({
  layout,
  categoryTitle,
  categoryHref,
  children,
  showSubcategories,
}: {
  layout: HomepageSectionLayoutKey
  categoryTitle: string
  categoryHref: string
  children: SectionChildChip[]
  showSubcategories: boolean
}): HomepageSectionChip[] {
  const fallbackLabel = FALLBACK_CHIP_LABELS[layout]
  const visibleChildren = showSubcategories ? children : []
  const hasBaseChips = Boolean(fallbackLabel)

  if (!hasBaseChips && visibleChildren.length === 0) return []

  return [
    {
      label: categoryTitle,
      href: categoryHref,
      active: true,
    },
    ...visibleChildren.map((child) => ({
      label: child.label,
      href: child.href,
      categoryId: child.categoryId,
    })),
    ...(visibleChildren.length === 0 && fallbackLabel
      ? [{ label: fallbackLabel, href: categoryHref }]
      : []),
  ]
}
