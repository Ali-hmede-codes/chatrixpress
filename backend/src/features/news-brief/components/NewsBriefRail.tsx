'use client'

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

import { ArrowLeftIcon } from '@/components/icons'

/** Pixels the mouse must move before a press counts as a drag, not a click. */
const DRAG_START = 6
/** A second press within this time counts from the slide the first one is moving to. */
const MOVING_MS = 700

/** Distance of each slide from the start (right) edge; slides further on are negative. */
function slideOffsets(rail: HTMLElement): number[] {
  const list = rail.firstElementChild
  if (!list) return []
  const edge = rail.getBoundingClientRect().right - parseFloat(getComputedStyle(rail).paddingRight)
  return [...list.children].map((slide) => slide.getBoundingClientRect().right - edge)
}

/**
 * The heading row and the row of headlines under it. Touch and trackpad use the
 * browser's own scrolling; buttons, arrow keys and mouse drag are added.
 */
export function NewsBriefRail({
  titleId,
  heading,
  children,
}: {
  titleId: string
  heading: ReactNode
  /** One list element. */
  children: ReactNode
}) {
  const railRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const goal = useRef({ index: 0, until: 0 })
  const [edges, setEdges] = useState({ start: true, end: true })

  function measure() {
    const rail = railRef.current
    if (!rail) return
    // In a right-to-left page scrollLeft goes from 0 to a negative number.
    const passed = Math.abs(rail.scrollLeft)
    const start = passed < 2
    const end = passed > rail.scrollWidth - rail.clientWidth - 2
    setEdges((old) => (old.start === start && old.end === end ? old : { start, end }))
  }

  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    const observer = new ResizeObserver(measure)
    observer.observe(rail)
    if (rail.firstElementChild) observer.observe(rail.firstElementChild)
    return () => observer.disconnect()
  }, [])

  /** Bring the next slide in that direction to the start edge. */
  function snap(forward: boolean) {
    const rail = railRef.current
    if (!rail || (forward ? edges.end : edges.start)) return
    const offsets = slideOffsets(rail)
    const moving = performance.now() < goal.current.until
    const index = moving
      ? goal.current.index + (forward ? 1 : -1)
      : forward
        ? offsets.findIndex((offset) => offset < -2)
        : offsets.findLastIndex((offset) => offset > 2)
    if (offsets[index] === undefined) return
    goal.current = { index, until: performance.now() + MOVING_MS }
    rail.scrollTo({ left: rail.scrollLeft + offsets[index] })
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const rail = event.currentTarget
    delete rail.dataset.dragged
    goal.current.until = 0
    drag.current =
      event.pointerType === 'mouse' && event.button === 0
        ? { x: event.clientX, left: rail.scrollLeft, moved: false }
        : null
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current) return
    const rail = event.currentTarget
    const distance = event.clientX - current.x
    if (!current.moved) {
      if (Math.abs(distance) < DRAG_START) return
      current.moved = true
      // Also turns off CSS snapping, which would fight the mouse.
      rail.dataset.dragged = 'true'
      rail.setPointerCapture(event.pointerId)
    }
    rail.scrollTo({ left: current.left - distance, behavior: 'instant' })
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (current?.moved) snap(event.clientX > current.x)
    // Cleared after the click event that follows this one.
    setTimeout(() => (drag.current = null))
  }

  const scrolls = !(edges.start && edges.end)
  return (
    <>
      <div className="news-brief-head">
        {heading}
        {scrolls ? (
          <div className="news-brief-arrows">
            {/* aria-disabled, so a focused button does not lose the focus at the end. */}
            <button
              type="button"
              className="news-brief-arrow news-brief-arrow-prev"
              aria-label="الأخبار السابقة في الموجز"
              aria-disabled={edges.start}
              onClick={() => snap(false)}
            >
              <ArrowLeftIcon />
            </button>
            <button
              type="button"
              className="news-brief-arrow"
              aria-label="الأخبار التالية في الموجز"
              aria-disabled={edges.end}
              onClick={() => snap(true)}
            >
              <ArrowLeftIcon />
            </button>
          </div>
        ) : null}
      </div>
      <div
        ref={railRef}
        className="news-brief-rail"
        role="group"
        aria-labelledby={titleId}
        tabIndex={scrolls ? 0 : undefined}
        data-scrolls={scrolls || undefined}
        onScroll={measure}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          snap(event.key === 'ArrowLeft')
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (drag.current?.moved) event.preventDefault()
        }}
      >
        {children}
      </div>
    </>
  )
}
