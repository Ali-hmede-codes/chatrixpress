'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { ArrowLeftIcon } from '@/components/icons'

/**
 * A row of cards that scrolls sideways, one screen at a time. Touch and
 * trackpad use the browser's own scrolling; the arrows are added for the mouse
 * and the dots show the place in the row. It never moves by itself.
 */
export function CardSlider({ label, children }: { label: string; children: ReactNode }) {
  const railRef = useRef<HTMLUListElement>(null)
  const [{ pages, page }, setPlace] = useState({ pages: 1, page: 0 })

  function measure() {
    const rail = railRef.current
    if (!rail || rail.clientWidth === 0) return
    const hidden = rail.scrollWidth - rail.clientWidth
    const pages = hidden < 4 ? 1 : Math.ceil(hidden / rail.clientWidth - 0.05) + 1
    // In a right-to-left page scrollLeft goes from 0 to a negative number.
    const passed = Math.abs(rail.scrollLeft)
    const page = hidden < 4 ? 0 : Math.round((passed / hidden) * (pages - 1))
    setPlace((old) => (old.pages === pages && old.page === page ? old : { pages, page }))
  }

  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    const observer = new ResizeObserver(measure)
    observer.observe(rail)
    return () => observer.disconnect()
  }, [])

  function move(step: 1 | -1) {
    const rail = railRef.current
    rail?.scrollBy({ left: -step * rail.clientWidth })
  }

  return (
    <div className="card-slider" role="group" aria-label={label}>
      <ul
        ref={railRef}
        className="card-slider-rail"
        onScroll={measure}
        data-more={page < pages - 1 || undefined}
      >
        {children}
      </ul>
      {pages > 1 ? (
        <div className="card-slider-controls">
          {/* aria-disabled, so a focused button does not lose the focus at the end. */}
          <button
            type="button"
            className="card-slider-arrow card-slider-arrow-prev"
            aria-label="البطاقات السابقة"
            aria-disabled={page === 0}
            onClick={() => move(-1)}
          >
            <ArrowLeftIcon />
          </button>
          <span className="card-slider-dots" aria-hidden="true">
            {Array.from({ length: pages }, (_, index) => (
              <span key={index} data-current={index === page || undefined} />
            ))}
          </span>
          <button
            type="button"
            className="card-slider-arrow"
            aria-label="البطاقات التالية"
            aria-disabled={page === pages - 1}
            onClick={() => move(1)}
          >
            <ArrowLeftIcon />
          </button>
        </div>
      ) : null}
    </div>
  )
}
