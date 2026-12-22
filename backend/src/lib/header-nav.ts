import { parentIdOf, type CategoryNode } from './categories'
import { categoryPath } from './urls'

export const MAX_HEADER_TOP_CATEGORIES = 8

export type HeaderCategoryNode = {
  id: string | number
  label: string
  url: string
  children: HeaderCategoryNode[]
}

export type HeaderCategoryNavigation = {
  top: HeaderCategoryNode[]
  more: HeaderCategoryNode[]
}

export type HeaderNavItem = {
  label: string
  url?: string
  newTab?: boolean | null
  children?: HeaderNavItem[]
}

function navOrderValue(category: CategoryNode): number | null {
  return typeof category.navOrder === 'number' && Number.isFinite(category.navOrder)
    ? category.navOrder
    : null
}

function createdAtValue(category: CategoryNode): number {
  if (!category.createdAt) return 0
  const parsed = Date.parse(category.createdAt)
  return Number.isFinite(parsed) ? parsed : 0
}

/** Sort categories by the admin position first, then newest-safe creation order. */
export function sortCategoriesForNav(categories: CategoryNode[]): CategoryNode[] {
  return [...categories].sort((left, right) => {
    const leftOrder = navOrderValue(left)
    const rightOrder = navOrderValue(right)
    if (leftOrder !== null || rightOrder !== null) {
      if (leftOrder === null) return 1
      if (rightOrder === null) return -1
      if (leftOrder !== rightOrder) return leftOrder - rightOrder
    }
    const leftCreated = createdAtValue(left)
    const rightCreated = createdAtValue(right)
    if (leftCreated !== rightCreated) return leftCreated - rightCreated
    return (left.title || left.slug).localeCompare(right.title || right.slug, 'ar')
  })
}

/**
 * Build the header category tree. Top-level categories are capped (8 by
 * default); extra roots go into the "المزيد" group. Children are recursive and
 * use the same admin order as their parents.
 */
export function buildHeaderCategoryNavigation(
  categories: CategoryNode[],
  maxTopLevel: number = MAX_HEADER_TOP_CATEGORIES,
): HeaderCategoryNavigation {
  const byId = new Map<string, CategoryNode>()
  for (const category of categories) byId.set(String(category.id), category)

  const childrenByParent = new Map<string, CategoryNode[]>()
  const roots: CategoryNode[] = []
  for (const category of categories) {
    const parentId = parentIdOf(category.parent)
    const parentKey = parentId === null ? null : String(parentId)
    if (parentKey && parentKey !== String(category.id) && byId.has(parentKey)) {
      const children = childrenByParent.get(parentKey) ?? []
      children.push(category)
      childrenByParent.set(parentKey, children)
    } else {
      roots.push(category)
    }
  }

  const build = (category: CategoryNode, ancestors: Set<string>): HeaderCategoryNode => {
    const key = String(category.id)
    const nextAncestors = new Set(ancestors)
    nextAncestors.add(key)
    const children = sortCategoriesForNav(childrenByParent.get(key) ?? [])
      .filter((child) => !nextAncestors.has(String(child.id)))
      .map((child) => build(child, nextAncestors))
    return {
      id: category.id,
      label: (category.title || category.slug || '').trim(),
      url: categoryPath(category, categories),
      children,
    }
  }

  const sorted = sortCategoriesForNav(roots).map((category) => build(category, new Set()))
  const limit = Math.max(1, Math.trunc(maxTopLevel))
  return {
    top: sorted.slice(0, limit),
    more: sorted.slice(limit),
  }
}

/** Decode and trim a path for comparing manual links with auto category paths. */
export function normalizeHeaderPath(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (!trimmed.startsWith('/')) return trimmed
  const withoutQuery = trimmed.split(/[?#]/, 1)[0] || '/'
  try {
    return decodeURIComponent(withoutQuery).replace(/\/+$/, '') || '/'
  } catch {
    return withoutQuery.replace(/\/+$/, '') || '/'
  }
}

/** Normalized paths for every category, used to hide duplicate manual links. */
export function categoryHeaderPathSet(categories: CategoryNode[]): Set<string> {
  return new Set(
    categories.map((category) => normalizeHeaderPath(categoryPath(category, categories))),
  )
}

function categoryToNavItem(category: HeaderCategoryNode): HeaderNavItem {
  return {
    label: category.label,
    url: category.url,
    children: category.children.map(categoryToNavItem),
  }
}

/**
 * Merge manual header links with automatic categories. Manual links that point
 * to an automatic category are hidden while categories are enabled; positions
 * "before"/"after" control where the category group sits, and "only" hides the
 * manual links. Extra top-level categories are grouped under «المزيد».
 */
export function buildHeaderNavigation({
  categories,
  manualItems,
  showCategories,
  categoriesPosition,
}: {
  categories: CategoryNode[]
  manualItems: HeaderNavItem[]
  showCategories: boolean
  categoriesPosition?: string | null
}): HeaderNavItem[] {
  if (!showCategories) return manualItems

  const categoryPaths = categoryHeaderPathSet(categories)
  const visibleManual = manualItems.filter(
    (item) => !item.url || !categoryPaths.has(normalizeHeaderPath(item.url)),
  )
  const categoryNav = buildHeaderCategoryNavigation(categories)
  const topCategories = categoryNav.top.map(categoryToNavItem)
  const moreGroup: HeaderNavItem | null =
    categoryNav.more.length > 0
      ? { label: 'المزيد', children: categoryNav.more.map(categoryToNavItem) }
      : null
  const autoItems = moreGroup ? [...topCategories, moreGroup] : topCategories

  if (categoriesPosition === 'only') return autoItems
  if (categoriesPosition === 'before') return [...autoItems, ...visibleManual]
  return [...visibleManual, ...autoItems]
}
