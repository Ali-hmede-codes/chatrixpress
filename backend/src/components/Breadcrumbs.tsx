import Link from 'next/link'

export type BreadcrumbItem = {
  label: string
  href?: string
}

/** Visible RTL breadcrumb trail; the same trail feeds the page's JSON-LD. */
export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (!items.length) return null
  return (
    <nav aria-label="مسار التصفح" className="breadcrumbs">
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5">
              {item.href && !isLast ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{item.label}</span>
              )}
              {!isLast ? (
                <span className="breadcrumb-sep" aria-hidden="true">
                  ‹
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
