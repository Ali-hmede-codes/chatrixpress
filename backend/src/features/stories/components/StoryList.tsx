'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import { ArrowLeftIcon, PlayIcon } from '@/components/icons'
import type { ResolvedMediaImage } from '@/components/MediaImage'
import type { StoryView } from '../lib/view'
import { StoryViewer } from './StoryViewer'

const SEEN_KEY = 'chatrixpress-seen-stories'
const SEEN_MAX = 200

/** Seen stories stay in this browser only; nothing is sent to the site. */
function readSeen(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

function useSeenStories() {
  const [seen, setSeen] = useState<string[]>([])
  useEffect(() => setSeen(readSeen()), [])
  const markSeen = useCallback(({ seenKey }: StoryView) => {
    const old = readSeen()
    if (old.includes(seenKey)) return
    const list = [seenKey, ...old].slice(0, SEEN_MAX)
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(list))
    } catch {
      // Private browsing: remembered until the page closes.
    }
    setSeen(list)
  }, [])
  return { seen, markSeen }
}

/** A story without a picture shows the first frame of its video. */
function StoryCover({
  image,
  story,
  sizes,
}: {
  image: ResolvedMediaImage | null
  story: StoryView
  sizes: string
}) {
  if (image) {
    return <Image src={image.src} alt="" width={image.width} height={image.height} sizes={sizes} />
  }
  return (
    <video src={`${story.slides[0].video}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} />
  )
}

/** Story buttons, as homepage circles or as cards, and the viewer they open. */
export function StoryList({
  stories,
  layout,
  moreHref,
}: {
  stories: StoryView[]
  layout: 'rail' | 'grid'
  /** Page with all stories: a last circle, and a button after the last story. */
  moreHref?: string
}) {
  const [open, setOpen] = useState<number | null>(null)
  const { seen, markSeen } = useSeenStories()
  const rail = layout === 'rail'

  return (
    <>
      <ul className={rail ? 'story-rail' : 'story-grid'}>
        {stories.map((story, index) => {
          const isSeen = seen.includes(story.seenKey)
          return (
            <li key={story.id}>
              <button
                type="button"
                className={rail ? 'story-ring' : 'story-card'}
                data-seen={isSeen || undefined}
                aria-haspopup="dialog"
                onClick={() => setOpen(index)}
              >
                <span className="story-cover" aria-hidden="true">
                  <StoryCover
                    story={story}
                    image={rail ? story.square : story.cover}
                    sizes={rail ? '80px' : '(max-width: 640px) 50vw, 15rem'}
                  />
                  {story.slides[0].video ? <PlayIcon className="story-play" /> : null}
                </span>
                <span className="story-label">
                  <span className="story-title" dir="auto">
                    {story.title}
                  </span>
                  {rail ? null : <span className="story-time">{story.time}</span>}
                  {isSeen ? <span className="sr-only">، شوهدت</span> : null}
                </span>
              </button>
            </li>
          )
        })}
        {moreHref ? (
          <li>
            <Link href={moreHref} className="story-ring story-ring-more">
              <span className="story-cover" aria-hidden="true">
                <ArrowLeftIcon />
              </span>
              <span className="story-label">
                عرض الكل<span className="sr-only"> من القصص</span>
              </span>
            </Link>
          </li>
        ) : null}
      </ul>
      {open !== null ? (
        <StoryViewer
          stories={stories}
          startIndex={open}
          moreHref={moreHref}
          onSeen={markSeen}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  )
}
