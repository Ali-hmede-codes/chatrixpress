import type {
  GlobalAfterReadHook,
  GlobalBeforeChangeHook,
  PayloadRequest,
} from 'payload'

import { parentIdOf, type CategoryNode } from '../../lib/categories'
import { sortCategoriesForNav } from '../../lib/header-nav'
import { MAX_HOMEPAGE_SECTIONS } from './limits'

export { MAX_HOMEPAGE_SECTIONS }

export const AUTO_HOMEPAGE_SECTION_ID_PREFIX = 'auto-homepage-section-'

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function relationKey(value: unknown): string | null {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (!isRecord(value)) return null
  const id = value.id
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}

function relationValue(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (!isRecord(value)) return null
  const id = value.id
  return typeof id === 'string' || typeof id === 'number' ? id : null
}

function sectionKeys(sections: unknown): Set<string> {
  const keys = new Set<string>()
  if (!Array.isArray(sections)) return keys
  for (const row of sections) {
    if (!isRecord(row)) continue
    const key = relationKey(row.category)
    if (key) keys.add(key)
  }
  return keys
}

/** Top-level categories, in the same admin order used by the header categories. */
export function sortRootCategoriesForHomepageSections(
  categories: CategoryNode[],
): CategoryNode[] {
  const knownIds = new Set(categories.map((category) => String(category.id)))
  const roots = categories.filter((category) => {
    const parentId = parentIdOf(category.parent)
    if (parentId === null) return true
    return (
      String(parentId) === String(category.id) || !knownIds.has(String(parentId))
    )
  })
  return sortCategoriesForNav(roots)
}

export function createAutoHomepageSection(category: CategoryNode): UnknownRecord {
  return {
    id: `${AUTO_HOMEPAGE_SECTION_ID_PREFIX}${String(category.id)}`,
    category: category.id,
    visible: true,
    layout: 'cards',
    limit: 4,
    showSubcategories: true,
  }
}

/**
 * Append top-level categories that are not already represented and are not in
 * the excluded list. Existing rows (and their order/design) stay untouched.
 */
export function fillHomepageSectionsWithCategories({
  sections,
  categories,
  excluded,
}: {
  sections: unknown
  categories: CategoryNode[]
  excluded?: unknown
}): unknown[] {
  const next = Array.isArray(sections) ? [...sections] : []
  if (next.length >= MAX_HOMEPAGE_SECTIONS) return next

  const present = sectionKeys(next)
  const excludedKeys = new Set<string>()
  if (Array.isArray(excluded)) {
    for (const value of excluded) {
      const key = relationKey(value)
      if (key) excludedKeys.add(key)
    }
  }

  for (const category of sortRootCategoriesForHomepageSections(categories)) {
    if (next.length >= MAX_HOMEPAGE_SECTIONS) break
    const key = String(category.id)
    if (present.has(key) || excludedKeys.has(key)) continue
    next.push(createAutoHomepageSection(category))
    present.add(key)
  }
  return next
}

/**
 * Reconcile the persistent exclusion list before a save.
 *
 * `sections` returned to the admin includes automatically appended rows, so
 * removing one of those rows must leave a durable exclusion instead of letting
 * the next read add it again. Adding a category back as a row removes it from
 * this list. Clearing an excluded category also re-enables it for auto-fill.
 */
export function reconcileHomepageSectionExclusions({
  previousSections,
  incomingSections,
  previousExcluded,
  incomingExcluded,
  trackRemovals,
}: {
  previousSections: unknown
  incomingSections: unknown
  previousExcluded?: unknown
  incomingExcluded?: unknown
  trackRemovals: boolean
}): Array<string | number> {
  const excluded = new Map<string, string | number>()
  const addExcluded = (value: unknown) => {
    const id = relationValue(value)
    if (id === null) return
    excluded.set(String(id), id)
  }

  const source = incomingExcluded === undefined ? previousExcluded : incomingExcluded
  if (Array.isArray(source)) source.forEach(addExcluded)

  const incomingKeys = sectionKeys(incomingSections)
  if (trackRemovals && Array.isArray(previousSections)) {
    for (const row of previousSections) {
      if (!isRecord(row)) continue
      const key = relationKey(row.category)
      if (!key || incomingKeys.has(key)) continue
      addExcluded(row.category)
    }
  }

  // A manually added row always wins over an old automatic exclusion.
  for (const key of incomingKeys) excluded.delete(key)
  return [...excluded.values()]
}

async function loadCategories(req: PayloadRequest): Promise<CategoryNode[]> {
  const result = await req.payload.find({
    collection: 'categories',
    depth: 0,
    limit: 1000,
    pagination: false,
    overrideAccess: true,
    req,
  })
  return result.docs as unknown as CategoryNode[]
}

/** Every homepage read sees missing top-level category sections automatically. */
export const fillHomepageSectionsOnRead: GlobalAfterReadHook = async ({ doc, req }) => {
  if (!isRecord(doc) || doc.autoAddSections === false) return doc
  try {
    const categories = await loadCategories(req)
    return {
      ...doc,
      sections: fillHomepageSectionsWithCategories({
        sections: doc.sections,
        categories,
        excluded: doc.excludedSectionCategories,
      }),
    }
  } catch (error) {
    console.error('[homepage] could not add automatic category sections.', error)
    return doc
  }
}

/** Persist new automatic rows and durable exclusions after an admin save. */
export const updateHomepageSectionsOnSave: GlobalBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (!isRecord(data) || !Array.isArray(data.sections)) return data
  const previous = isRecord(originalDoc) ? originalDoc : {}
  const autoEnabled =
    typeof data.autoAddSections === 'boolean'
      ? data.autoAddSections
      : previous.autoAddSections !== false
  if (!autoEnabled) return data

  const incomingExcluded =
    data.excludedSectionCategories === undefined
      ? previous.excludedSectionCategories
      : data.excludedSectionCategories
  const excluded = reconcileHomepageSectionExclusions({
    previousSections: previous.sections,
    incomingSections: data.sections,
    previousExcluded: previous.excludedSectionCategories,
    incomingExcluded,
    trackRemovals: previous.autoAddSections !== false,
  })

  try {
    const categories = await loadCategories(req)
    return {
      ...data,
      autoAddSections: true,
      sections: fillHomepageSectionsWithCategories({
        sections: data.sections,
        categories,
        excluded,
      }),
      excludedSectionCategories: excluded,
    }
  } catch (error) {
    console.error('[homepage] could not save automatic category sections.', error)
    return { ...data, excludedSectionCategories: excluded }
  }
}
