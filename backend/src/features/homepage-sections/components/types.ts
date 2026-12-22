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
}

export type HomepageSectionSidePanel = {
  category: HomepageSectionCategory
  articles: AnyDoc[]
}

export type HomepageSectionData = {
  id: string
  layout: HomepageSectionLayoutKey
  category: HomepageSectionCategory
  articles: AnyDoc[]
  chips: HomepageSectionChip[]
  sidePanels: HomepageSectionSidePanel[]
}
