import { parentIdOf, type CategoryNode } from './categories'
import { sortCategoriesForNav } from './header-nav'
import { categoryPath } from './urls'

export type CategorySectionNavItem = {
  id: string | number
  label: string
  href: string
  active: boolean
}

export const SECTION_NAV_ALL_LABEL = 'الكل'

function childrenOf(id: string | number, all: CategoryNode[]): CategoryNode[] {
  return all.filter(
    (node) =>
      String(node.id) !== String(id) && String(parentIdOf(node.parent) ?? '') === String(id),
  )
}

/**
 * Section bar of a category page: "الكل", then the subcategories in the admin's
 * header order. A subcategory without children of its own shows its parent's
 * bar, so the bar stays in place while readers move between subcategories.
 */
export function buildCategorySectionNav(
  category: CategoryNode,
  all: CategoryNode[],
): CategorySectionNavItem[] {
  let root = category
  let children = childrenOf(category.id, all)
  if (children.length === 0) {
    const parentId = parentIdOf(category.parent)
    const parent =
      parentId === null ? undefined : all.find((node) => String(node.id) === String(parentId))
    if (!parent || String(parent.id) === String(category.id)) return []
    root = parent
    children = childrenOf(parent.id, all)
  }
  return [root, ...sortCategoriesForNav(children)].map((node) => ({
    id: node.id,
    label: node === root ? SECTION_NAV_ALL_LABEL : node.title?.trim() || node.slug,
    href: categoryPath(node, all),
    active: String(node.id) === String(category.id),
  }))
}
