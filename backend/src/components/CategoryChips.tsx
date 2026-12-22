import Link from 'next/link'

export type CategoryChipItem = {
  label: string
  href: string
}

/** Child-category chips linking to nested category pages (docs/06 4.4). */
export function CategoryChips({ items, label = 'التصنيفات الفرعية' }: { items: CategoryChipItem[]; label?: string }) {
  if (items.length === 0) return null
  return (
    <nav aria-label={label} className="my-4">
      <ul className="flex flex-wrap items-center gap-2 list-none p-0 m-0">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="badge badge-outline no-underline py-1 px-3">
              <span dir="auto">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
