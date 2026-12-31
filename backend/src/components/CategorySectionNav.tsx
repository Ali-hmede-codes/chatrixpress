import Link from 'next/link'

import type { CategorySectionNavItem } from '@/lib/category-section-nav'

/** Subcategory tabs on the bottom rule of the category header (docs/06 4.4). */
export function CategorySectionNav({
  items,
  isFirstPage,
}: {
  items: CategorySectionNavItem[]
  /** Later pages keep the tab marked, but it is then a link back to page 1. */
  isFirstPage: boolean
}) {
  if (items.length === 0) return null
  return (
    <nav aria-label="التصنيفات الفرعية" className="category-nav">
      <ul>
        {items.map((item) => (
          <li key={String(item.id)}>
            <Link
              href={item.href}
              aria-current={item.active ? (isFirstPage ? 'page' : 'true') : undefined}
            >
              <span dir="auto">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
