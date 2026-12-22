import { APIError } from 'payload'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
} from 'payload'

import {
  getCategoryAndDescendantIds,
  parentIdOf,
  wouldCreateCategoryCycle,
  type CategoryNode,
} from '../lib/categories'
import { purgeEverything } from '../lib/cloudflare'
import { slugifyArabic } from '../lib/arabic'
import { findAvailableSlug, RESERVED_TAXONOMY_SLUGS, validateManualSlug } from '../lib/slugs'

type RawCategory = {
  id: string | number
  title?: string
  slug: string
  parent?: string | number | { id: string | number } | null
  breadcrumbs?: Array<{ slug?: string }>
}

async function loadAllCategories(payload: {
  find: (args: Record<string, unknown>) => Promise<{ docs: unknown[] }>
}, req?: unknown): Promise<RawCategory[]> {
  const result = await payload.find({
    collection: 'categories',
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  return result.docs as RawCategory[]
}

async function slugExists(
  payload: {
    find: (args: Record<string, unknown>) => Promise<{ totalDocs: number }>
  },
  candidate: string,
  excludeId?: string | number,
  req?: unknown,
): Promise<boolean> {
  const where: Record<string, unknown> = { slug: { equals: candidate } }
  if (excludeId !== undefined) {
    where.and = [{ slug: { equals: candidate } }, { id: { not_equals: excludeId } }]
    delete where.slug
  }
  const res = await payload.find({
    collection: 'categories',
    where,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  return res.totalDocs > 0
}

/**
 * Slug generation/validation for categories: auto from title when empty,
 * unique globally, valid format, never the reserved pagination word.
 */
export const validateCategorySlug: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const rawSlug = typeof data.slug === 'string' ? data.slug.trim() : ''
  const payload = req.payload as unknown as {
    find: (args: Record<string, unknown>) => Promise<{ docs: unknown[]; totalDocs: number }>
  }

  if (!rawSlug) {
    if (operation === 'create') {
      const title = typeof data.title === 'string' ? data.title : String(originalDoc?.title ?? '')
      const base = slugifyArabic(title, 'category')
      const free = await findAvailableSlug(base, (candidate) =>
        slugExists(payload, candidate, undefined, req),
      )
      data.slug = free
    } else {
      data.slug = (originalDoc as { slug?: string } | undefined)?.slug ?? ''
    }
  } else {
    const check = validateManualSlug(rawSlug, {
      reserved: RESERVED_TAXONOMY_SLUGS,
      label: 'رابط التصنيف',
    })
    if (!check.ok) throw new APIError(check.error, 400)
    data.slug = check.slug
  }

  if (!rawSlug && operation === 'create') {
    // Generated slugs are already format-checked; ensure reserved word never slips in.
    if ((RESERVED_TAXONOMY_SLUGS as readonly string[]).includes(String(data.slug))) {
      data.slug = `${data.slug}-2`
    }
  }
  return data
}

/** Reject assigning a category as its own ancestor (cycle guard). */
export const preventCategoryCycles: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (operation !== 'update' || !data || data.parent === undefined) return data
  const payload = req.payload as unknown as {
    find: (args: Record<string, unknown>) => Promise<{ docs: unknown[] }>
  }
  const all = (await loadAllCategories(payload, req)) as CategoryNode[]
  const id = (originalDoc as { id?: string | number } | undefined)?.id
  if (id === undefined) return data
  const newParentId = parentIdOf(data.parent as RawCategory['parent'])
  if (wouldCreateCategoryCycle(id, newParentId, all)) {
    throw new APIError('لا يمكن نقل التصنيف ليصبح تابعًا لنفسه أو لأحد تصنيفاته الفرعية.', 400)
  }
  return data
}

/**
 * Category changes now affect the site-wide header navigation as well as their
 * own paths, so purge everything. Never throws into the save.
 */
async function purgeCategoryChange(): Promise<void> {
  try {
    const result = await purgeEverything()
    if (!result.ok) {
      console.error('[purge] purgeEverything failed after category change.')
    }
  } catch (error) {
    console.error('[purge] purgeEverything failed after category change.', error)
  }
}

export const purgeCategoryAfterChange: CollectionAfterChangeHook = async ({
  doc,
}) => {
  await purgeCategoryChange()
  return doc
}

export const purgeCategoryAfterDelete: CollectionAfterDeleteHook = async ({ doc }) => {
  await purgeCategoryChange()
  return doc
}

export { getCategoryAndDescendantIds }
