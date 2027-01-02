'use client'

import { useEffect } from 'react'

/** Every section under the top of the homepage. */
export const HOME_SECTION = '.home-page > :is(.section-block, .home-secondary)'
const HEADING = ':is(.section-heading-row, .section-media-heading, .news-brief-head)'

/** What enters as one piece. A match inside another match moves with it. */
const PIECES = [
  '.top-story:not(.top-story-lead)',
  '.breaking-now',
  HEADING,
  '.section-chips',
  '.news-brief-rail',
  '.podcast-carousel',
  '.card-slider',
  '.open-story',
  '.writer-story',
  '.trending-lead',
  '.trending-row',
  '.media-overlay-card',
  '.media-card',
  '.media-row',
  '.article-card',
  '.story-row',
  '.author-card',
].join(',')

const EASING = 'cubic-bezier(0.22, 0.8, 0.24, 1)'
const DURATION_MS = 650
/** Pieces that appear together follow each other. */
const STAGGER_MS = 65
const MAX_STAGGER_STEPS = 6

/**
 * Homepage entrance motion: what is below the screen when the page opens rises
 * into place as the reader reaches it, and the line of each section is drawn
 * from its dot. What is already on the screen never moves.
 *
 * The animations run on the elements themselves and are removed at the end, so
 * nothing is hidden without JavaScript or for readers who asked for less motion.
 */
export function HomeMotion() {
  useEffect(() => {
    const page = document.querySelector('.home-page')
    if (!page || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return

    const waiting = new Map<Element, Animation[]>()

    function hold(element: Element, keyframe: Keyframe, options: KeyframeAnimationOptions = {}) {
      const animation = element.animate([keyframe, {}], {
        duration: DURATION_MS,
        easing: EASING,
        fill: 'backwards',
        ...options,
      })
      animation.pause()
      return animation
    }

    function prepare(piece: Element): Animation[] {
      const animations = [hold(piece, { opacity: 0, translate: '0 1.75rem' })]
      const section = piece.closest(HOME_SECTION)
      if (section && piece === section.querySelector(HEADING)) {
        animations.push(
          hold(
            section,
            { clipPath: 'inset(0 0 2px 100%)' },
            { pseudoElement: '::before', duration: 1100 },
          ),
        )
        const title = piece.querySelector('h2')
        if (title) animations.push(hold(title, { scale: '0' }, { pseudoElement: '::before' }))
      }
      return animations
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let step = 0
        for (const { target, isIntersecting } of entries) {
          const animations = waiting.get(target)
          if (!isIntersecting) {
            if (!animations) waiting.set(target, prepare(target))
            continue
          }
          observer.unobserve(target)
          if (!animations) continue
          waiting.delete(target)
          const delay = Math.min(step++, MAX_STAGGER_STEPS) * STAGGER_MS
          for (const animation of animations) {
            animation.effect?.updateTiming({ delay })
            animation.play()
          }
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    )

    for (const piece of page.querySelectorAll(PIECES)) {
      if (!piece.parentElement?.closest(PIECES)) observer.observe(piece)
    }

    function showAll() {
      observer.disconnect()
      for (const animations of waiting.values()) {
        for (const animation of animations) animation.cancel()
      }
      waiting.clear()
    }

    window.addEventListener('beforeprint', showAll)
    return () => {
      window.removeEventListener('beforeprint', showAll)
      showAll()
    }
  }, [])

  return null
}
