'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'

import { ArrowLeftIcon } from '@/components/icons'

export type PodcastSlide = {
  id: string
  title: string
  href: string
  meta: string
  image: {
    src: string
    width: number
    height: number
    alt: string
  } | null
}

function relativeOffset(index: number, active: number, count: number): number {
  let diff = (index - active + count) % count
  if (diff > count / 2) diff -= count
  return diff
}

/** Manual, no-autoplay, cyclic 3D coverflow podcast carousel. */
export function PodcastCarousel({ slides }: { slides: PodcastSlide[] }) {
  const [active, setActive] = useState(0)
  const count = slides.length

  if (count === 0) return null

  function move(step: number) {
    setActive((current) => (current + step + count) % count)
  }

  return (
    <div className="podcast-carousel" role="region" aria-label="بودكاست">
      <div className="podcast-stage">
        {slides.map((slide, index) => {
          const diff = relativeOffset(index, active, count)
          const visible = Math.abs(diff) <= 1
          const position =
            diff === 0
              ? 'active'
              : diff === 1
                ? 'next'
                : diff === -1
                  ? 'prev'
                  : diff > 1
                    ? 'hidden-next'
                    : 'hidden-prev'

          return (
            <article
              key={slide.id}
              className={`podcast-card${diff === 0 ? ' podcast-card-active' : ''}`}
              data-position={position}
              aria-current={diff === 0 ? 'true' : undefined}
              aria-hidden={visible ? undefined : true}
            >
              <Link
                href={slide.href}
                className="podcast-card-link"
                tabIndex={visible ? undefined : -1}
              >
                {slide.image ? (
                  <Image
                    src={slide.image.src}
                    alt={slide.image.alt}
                    width={slide.image.width}
                    height={slide.image.height}
                    sizes="(max-width: 640px) 82vw, (max-width: 1100px) 55vw, 520px"
                    className="podcast-card-image"
                  />
                ) : (
                  <span className="podcast-card-fallback" aria-hidden="true" />
                )}
                <span className="podcast-card-shade" aria-hidden="true" />
                <span className="podcast-card-copy">
                  {slide.meta ? (
                    <span className="podcast-card-meta" dir="auto">
                      {slide.meta}
                    </span>
                  ) : null}
                  <span className="podcast-card-title" dir="auto">
                    {slide.title}
                  </span>
                </span>
              </Link>
            </article>
          )
        })}
      </div>
      {count > 1 ? (
        <>
          <button
            type="button"
            className="podcast-arrow podcast-arrow-prev"
            onClick={() => move(-1)}
            aria-label="البودكاست السابق"
          >
            <ArrowLeftIcon />
          </button>
          <button
            type="button"
            className="podcast-arrow podcast-arrow-next"
            onClick={() => move(1)}
            aria-label="البودكاست التالي"
          >
            <ArrowLeftIcon />
          </button>
        </>
      ) : null}
    </div>
  )
}
