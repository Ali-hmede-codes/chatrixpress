import Link from 'next/link'

function pageWindow(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set<number>([1, total, current - 1, current, current + 1])
  if (current <= 4) [2, 3, 4, 5].forEach((n) => pages.add(n))
  if (current >= total - 3) [total - 4, total - 3, total - 2, total - 1].forEach((n) => pages.add(n))
  const sorted = Array.from(pages)
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b)
  const out: Array<number | 'ellipsis'> = []
  let previous = 0
  for (const n of sorted) {
    if (previous && n - previous > 1) out.push('ellipsis')
    out.push(n)
    previous = n
  }
  return out
}

export function Pagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number
  totalPages: number
  hrefFor: (page: number) => string
}) {
  if (totalPages <= 1) return null
  const current = Math.min(Math.max(1, page), totalPages)
  const items = pageWindow(current, totalPages)
  return (
    <nav aria-label="ترقيم الصفحات" className="pagination">
      {current > 1 ? (
        <Link href={hrefFor(current - 1)} rel="prev" aria-label="الصفحة السابقة">
          السابق
        </Link>
      ) : (
        <span className="is-disabled" aria-disabled="true">
          السابق
        </span>
      )}
      {items.map((item, index) =>
        item === 'ellipsis' ? (
          <span key={`e-${index}`} aria-hidden="true" className="px-1">
            …
          </span>
        ) : item === current ? (
          <span key={item} aria-current="page">
            {item}
          </span>
        ) : (
          <Link key={item} href={hrefFor(item)} aria-label={`الصفحة ${item}`}>
            {item}
          </Link>
        ),
      )}
      {current < totalPages ? (
        <Link href={hrefFor(current + 1)} rel="next" aria-label="الصفحة التالية">
          التالي
        </Link>
      ) : (
        <span className="is-disabled" aria-disabled="true">
          التالي
        </span>
      )}
    </nav>
  )
}
