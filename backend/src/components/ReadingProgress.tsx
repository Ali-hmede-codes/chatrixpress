'use client'

import { useEffect, useRef } from 'react'

/** Thin line at the top of the window: how much of the story has been read. */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = document.getElementById(targetId)
    if (!target) return
    let frame = 0
    const update = () => {
      frame = 0
      const end = target.getBoundingClientRect().bottom + window.scrollY - window.innerHeight
      const read = end > 0 ? Math.min(1, Math.max(0, window.scrollY / end)) : 0
      bar.current?.style.setProperty('transform', `scaleX(${read})`)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [targetId])

  return <div ref={bar} className="reading-progress" aria-hidden="true" />
}
