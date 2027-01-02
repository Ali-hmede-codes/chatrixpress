'use client'

import { useEffect, useState } from 'react'

import { HOME_SECTION } from './HomeMotion'

/** The top of the page, then every section that is on the page now. */
function findStops(): Element[] {
  const page = document.querySelector('.home-page')
  return page ? [page, ...page.querySelectorAll(HOME_SECTION)] : []
}

/** The last part whose start has passed the upper part of the screen. */
function currentStop(): number {
  const root = document.documentElement
  const stops = findStops()
  if (window.scrollY > 0 && window.scrollY + root.clientHeight >= root.scrollHeight - 2) {
    return stops.length - 1
  }
  const line = root.clientHeight * 0.4
  return Math.max(0, stops.findLastIndex((stop) => stop.getBoundingClientRect().top <= line))
}

/**
 * Dots at the side of the homepage, one for each section. They show
 * where the reader is; a click goes to that section. Wide screens only.
 */
export function SectionDots() {
  const [labels, setLabels] = useState<string[]>([])
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const update = () => setCurrent(currentStop())
    setLabels(
      findStops().map((stop, index) =>
        index === 0 ? 'أبرز الأخبار' : stop.querySelector('h2')?.textContent?.trim() || 'قسم',
      ),
    )
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  function goTo(index: number) {
    if (index === 0) {
      window.scrollTo({ top: 0 })
      return
    }
    const section = findStops()[index]
    // The next Tab press continues from the section, not from the dots.
    section?.querySelector<HTMLElement>('h2 a')?.focus({ preventScroll: true })
    section?.scrollIntoView()
  }

  if (labels.length < 3) return null
  return (
    <nav className="section-dots" aria-label="أقسام الصفحة">
      {labels.map((label, index) => (
        <button
          key={index}
          type="button"
          aria-current={index === current ? 'true' : undefined}
          onClick={() => goTo(index)}
        >
          <span className="section-dots-label" dir="auto">
            {label}
          </span>
        </button>
      ))}
    </nav>
  )
}
