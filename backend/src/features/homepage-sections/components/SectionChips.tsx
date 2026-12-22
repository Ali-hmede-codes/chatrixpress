import Link from 'next/link'

import type { HomepageSectionChip } from './types'

/** Cluster of filter/category chips; the active chip is the current section. */
export function SectionChips({ chips }: { chips: HomepageSectionChip[] }) {
  const list = chips.filter((chip) => chip && chip.label)
  if (list.length === 0) return null
  return (
    <div className="section-chips" aria-label="تصفية القسم">
      {list.map((chip) =>
        chip.href && !chip.active ? (
          <Link
            key={`${chip.label}-${chip.href}`}
            href={chip.href}
            className="section-chip"
          >
            <span dir="auto">{chip.label}</span>
          </Link>
        ) : (
          <span
            key={`${chip.label}-${chip.href ?? 'active'}`}
            className={chip.active ? 'section-chip section-chip-active' : 'section-chip'}
            aria-current={chip.active ? 'page' : undefined}
          >
            <span dir="auto">{chip.label}</span>
          </span>
        ),
      )}
    </div>
  )
}
