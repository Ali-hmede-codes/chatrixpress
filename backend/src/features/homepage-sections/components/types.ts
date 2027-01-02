import type { AnyDoc } from '@/lib/public'
import type { HomepageSectionLayoutKey } from '../layouts'

export type HomepageSectionCategory = {
  id: string | number
  title: string
  href: string
}

export type HomepageSectionChip = {
  label: string
  href: string | null
  active?: boolean
  /** Set on subcategory chips; selects the matching in-place view. */
  categoryId?: string
}

export type HomepageSectionSidePanel = {
  category: HomepageSectionCategory
  articles: AnyDoc[]
}

export type HomepageSectionSubcategory = {
  category: HomepageSectionCategory
  articles: AnyDoc[]
}

export type HomepageSectionData = {
  id: string
  layout: HomepageSectionLayoutKey
  /** The admin's own heading, or the category's name. */
  title: string
  category: HomepageSectionCategory
  articles: AnyDoc[]
  chips: HomepageSectionChip[]
  /** One preloaded view per visible subcategory chip. */
  subcategories: HomepageSectionSubcategory[]
  sidePanels: HomepageSectionSidePanel[]
}
