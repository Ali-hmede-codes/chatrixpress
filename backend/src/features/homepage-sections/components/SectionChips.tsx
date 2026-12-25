'use client'

import Link from 'next/link'
import { useId, useState, type ReactNode } from 'react'

import type { HomepageSectionChip } from './types'

export type SectionSwitcherView = {
  categoryId: string
  content: ReactNode
}

/**
 * Chip row plus the section body it controls. A subcategory chip shows that
 * subcategory's articles in place and never leaves the homepage; the main
 * category chip brings the full section back. Chips without a loaded view
 * (the video/podcast "all" chip) stay ordinary links.
 */
export function SectionChips({
  chips,
  views,
  children,
}: {
  chips: HomepageSectionChip[]
  views: SectionSwitcherView[]
  children: ReactNode
}) {
  const panelId = useId()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = views.find((view) => view.categoryId === selectedId) ?? null
  const list = chips.filter((chip) => chip.label)

  return (
    <>
      {list.length > 0 ? (
        <div className="section-chips" role="group" aria-label="تصفية القسم">
          {list.map((chip) => {
            const key = `${chip.label}-${chip.href ?? ''}-${chip.categoryId ?? ''}`
            const label = <span dir="auto">{chip.label}</span>
            const view = views.find((item) => item.categoryId === chip.categoryId)
            if (view || (chip.active && views.length > 0)) {
              const target = view ? view.categoryId : null
              const pressed = (selected?.categoryId ?? null) === target
              return (
                <button
                  key={key}
                  type="button"
                  className={pressed ? 'section-chip section-chip-active' : 'section-chip'}
                  aria-pressed={pressed}
                  aria-controls={panelId}
                  onClick={() => setSelectedId(target)}
                >
                  {label}
                </button>
              )
            }
            if (chip.active || !chip.href) {
              return (
                <span
                  key={key}
                  className={chip.active ? 'section-chip section-chip-active' : 'section-chip'}
                  aria-current={chip.active ? 'true' : undefined}
                >
                  {label}
                </span>
              )
            }
            return (
              <Link key={key} href={chip.href} className="section-chip">
                {label}
              </Link>
            )
          })}
        </div>
      ) : null}
      <div id={panelId} key={selected?.categoryId ?? 'main'}>
        {selected ? selected.content : children}
      </div>
    </>
  )
}
