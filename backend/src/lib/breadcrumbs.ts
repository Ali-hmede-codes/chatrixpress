/**
 * Visible + JSON-LD breadcrumb trails (docs/06 section 4, docs/07 section 5).
 * The same trail feeds <Breadcrumbs /> and the page's BreadcrumbList node so
 * the structured data always matches what the reader sees.
 */

import type { BreadcrumbItem } from '@/components/Breadcrumbs'
import { getCategoryAncestors, type CategoryNode } from './categories'
import type { Crumb } from './seo/schema'
import {
  absoluteUrl,
  AUTHORS_INDEX_PATH,
  categoryPath,
  encodeSegment,
} from './urls'

export type Trail = {
  visible: BreadcrumbItem[]
  schema: Crumb[]
}

export const HOME_LABEL = 'الرئيسية'
export const AUTHORS_LABEL = 'الكتّاب'

function buildTrail(items: Array<{ label: string; href?: string }>): Trail {
  const visible: BreadcrumbItem[] = items.map((item) => ({
    label: item.label,
    href: item.href,
  }))
  const schema: Crumb[] = items
    .filter((item): item is { label: string; href: string } => typeof item.href === 'string')
    .map((item) => ({ name: item.label, url: absoluteUrl(item.href) }))
  return { visible, schema }
}

function categoryLabel(category: CategoryNode): string {
  const title = typeof category.title === 'string' ? category.title.trim() : ''
  return title || category.slug
}

/** Home › ancestor categories › current category (last item not linked). */
export function categoryTrail(category: CategoryNode, all: CategoryNode[]): Trail {
  const ancestors = getCategoryAncestors(category, all)
  const items: Array<{ label: string; href?: string }> = [{ label: HOME_LABEL, href: '/' }]
  for (const ancestor of ancestors) {
    items.push({
      label: categoryLabel(ancestor),
      href: categoryPath(ancestor, all),
    })
  }
  items.push({
    label: categoryLabel(category),
    href: categoryPath(category, all),
  })
  return buildTrail(items)
}

/** Home › ancestors › primary category › article title (title not linked). */
export function articleTrail(
  articleTitle: string,
  category: CategoryNode | null,
  all: CategoryNode[],
): Trail {
  const items: Array<{ label: string; href?: string }> = [{ label: HOME_LABEL, href: '/' }]
  if (category) {
    for (const ancestor of getCategoryAncestors(category, all)) {
      items.push({ label: categoryLabel(ancestor), href: categoryPath(ancestor, all) })
    }
    items.push({ label: categoryLabel(category), href: categoryPath(category, all) })
  }
  items.push({ label: articleTitle })
  return buildTrail(items)
}

/** Home › label (label linked and used as the page's canonical URL). */
export function leafTrail(label: string, canonicalPath: string): Trail {
  return buildTrail([
    { label: HOME_LABEL, href: '/' },
    { label, href: canonicalPath },
  ])
}

/** Home › label (plain leaf, no canonical link for the current entity). */
export function pageTrail(label: string, canonicalPath: string): Trail {
  const trail = buildTrail([
    { label: HOME_LABEL, href: '/' },
    { label, href: canonicalPath },
  ])
  // Visible trail: current page is never a link.
  trail.visible = trail.visible.map((item, index) =>
    index === trail.visible.length - 1 ? { label: item.label } : item,
  )
  return trail
}

/** Home › "الكتّاب" directory. */
export function authorsTrail(): Trail {
  return pageTrail(AUTHORS_LABEL, AUTHORS_INDEX_PATH)
}

/** Home › "الكتّاب" › author name (current author not linked). */
export function authorTrail(authorName: string, authorHref: string): Trail {
  const trail = buildTrail([
    { label: HOME_LABEL, href: '/' },
    { label: AUTHORS_LABEL, href: AUTHORS_INDEX_PATH },
    { label: authorName, href: authorHref },
  ])
  trail.visible = trail.visible.map((item, index) =>
    index === trail.visible.length - 1 ? { label: item.label } : item,
  )
  return trail
}

/** Standard article canonical path helper re-exported for crumbs. */
export function encodedArticleCrumb(id: string | number, slug: string): string {
  return `/article/${encodeSegment(id)}/${encodeSegment(slug)}`
}
