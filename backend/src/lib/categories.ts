/**
 * Pure category tree helpers. Categories are a small list loaded per request;
 * descendants are computed in memory (docs/04-data-model.md section 5).
 */

export type CategoryNode = {
  id: string | number
  slug: string
  title?: string
  parent?: string | number | { id: string | number } | null
  navOrder?: number | null
  createdAt?: string | null
}

export function parentIdOf(
  parent: CategoryNode['parent'],
): string | number | null {
  if (parent === null || parent === undefined) return null
  if (typeof parent === 'object') return parent.id ?? null
  return parent
}

/** Get the descendant ids of a category (including itself), cycle-safe. */
export function getCategoryAndDescendantIds(
  categoryId: string | number,
  all: CategoryNode[],
): Array<string | number> {
  const childrenByParent = new Map<string, CategoryNode[]>()
  for (const c of all) {
    const pid = parentIdOf(c.parent)
    if (pid === null || pid === undefined) continue
    const key = String(pid)
    const list = childrenByParent.get(key) || []
    list.push(c)
    childrenByParent.set(key, list)
  }

  const result: Array<string | number> = []
  const seen = new Set<string>()
  const queue: Array<string | number> = [categoryId]
  while (queue.length > 0) {
    const current = queue.shift() as string | number
    const key = String(current)
    if (seen.has(key)) continue
    seen.add(key)
    result.push(current)
    const children = childrenByParent.get(key) || []
    for (const child of children) {
      if (!seen.has(String(child.id))) queue.push(child.id)
    }
  }
  return result
}

/** Root-to-node slug segments for a category. */
export function getCategorySlugPath(
  category: CategoryNode,
  all: CategoryNode[],
): string[] {
  const byId = new Map<string, CategoryNode>()
  for (const c of all) byId.set(String(c.id), c)

  const path: string[] = [category.slug]
  const seen = new Set<string>([String(category.id)])
  let current: CategoryNode | undefined = category
  let guard = 0
  while (current && guard < 64) {
    guard += 1
    const pid = parentIdOf(current.parent)
    if (pid === null || pid === undefined) break
    const key = String(pid)
    if (seen.has(key)) break
    seen.add(key)
    const parent = byId.get(key)
    if (!parent) break
    path.unshift(parent.slug)
    current = parent
  }
  return path
}

/** Root-to-node ancestors (excluding the node itself). */
export function getCategoryAncestors(
  category: CategoryNode,
  all: CategoryNode[],
): CategoryNode[] {
  const byId = new Map<string, CategoryNode>()
  for (const c of all) byId.set(String(c.id), c)

  const ancestors: CategoryNode[] = []
  const seen = new Set<string>([String(category.id)])
  let current: CategoryNode | undefined = category
  let guard = 0
  while (current && guard < 64) {
    guard += 1
    const pid = parentIdOf(current.parent)
    if (pid === null || pid === undefined) break
    const key = String(pid)
    if (seen.has(key)) break
    seen.add(key)
    const parent = byId.get(key)
    if (!parent) break
    ancestors.unshift(parent)
    current = parent
  }
  return ancestors
}

/**
 * Categories to offer as section navigation chips. A parent category offers
 * its immediate children. A child category with no children of its own offers
 * its siblings under the same parent, so a child-only section can still link
 * visitors to the other subcategories at that level.
 */
export function getCategoryChipNodes(
  categoryId: string | number,
  all: CategoryNode[],
): CategoryNode[] {
  const node = all.find((candidate) => String(candidate.id) === String(categoryId))
  if (!node || typeof node.slug !== 'string' || !node.slug) return []
  const children = all.filter(
    (candidate) => String(parentIdOf(candidate.parent) ?? '') === String(node.id),
  )
  if (children.length > 0) return children
  const parentId = parentIdOf(node.parent)
  if (parentId === null) return []
  return all.filter(
    (candidate) =>
      String(candidate.id) !== String(node.id) &&
      String(parentIdOf(candidate.parent) ?? '') === String(parentId),
  )
}

/** Guard against assigning a category as its own ancestor. */
export function wouldCreateCategoryCycle(
  categoryId: string | number,
  newParentId: string | number | null | undefined,
  all: CategoryNode[],
): boolean {
  if (newParentId === null || newParentId === undefined) return false
  if (String(categoryId) === String(newParentId)) return true
  const descendants = getCategoryAndDescendantIds(categoryId, all).map(String)
  return descendants.includes(String(newParentId))
}
