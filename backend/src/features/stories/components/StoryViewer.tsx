'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { flushSync } from 'react-dom'

import {
  ArrowLeftIcon,
  CloseIcon,
  PauseIcon,
  PlayIcon,
  VolumeIcon,
} from '@/components/icons'
import type { StorySlide, StoryView } from '../lib/view'

const IMAGE_MS = 6000
const SWIPE_MS = 260
/** A press longer than this is a hold (pause), not a tap. */
const TAP_MS = 300
/** Pixels a finger moves before a press becomes a swipe. */
const SWIPE_START = 10
const CLOSE_DISTANCE = 120
/** Share of the width, from the right edge, where a tap goes back. */
const BACK_ZONE = 0.3

type Gesture = { x: number; y: number; at: number; axis: 'x' | 'y' | null }

const slideKey = (story: StoryView, slide: StorySlide) => `${story.id}/${slide.id}`

/**
 * Full-screen stories, right to left like the page: a tap on the left or a
 * swipe to the right goes forward. A press pauses and a swipe down closes.
 * The stories on both sides are already in place, so they follow the finger.
 * With `moreHref`, the last story ends on a button to all stories.
 */
export function StoryViewer({
  stories,
  startIndex,
  moreHref,
  onSeen,
  onClose,
}: {
  stories: StoryView[]
  startIndex: number
  moreHref?: string
  onSeen: (story: StoryView) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const endLinkRef = useRef<HTMLAnchorElement>(null)
  const elapsed = useRef(0)
  const gesture = useRef<Gesture | null>(null)
  const moveTimer = useRef<number | undefined>(undefined)

  const [position, setPosition] = useState({ story: startIndex, slide: 0 })
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [moving, setMoving] = useState(false)
  const [hidden, setHidden] = useState(false)
  /** The last story is over and the button to all stories is showing. */
  const [ended, setEnded] = useState(false)
  const [muted, setMuted] = useState(true)
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set())
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())

  const story = stories[position.story]
  const slide = story.slides[position.slide]
  const key = slideKey(story, slide)
  const playsVideo = slide.video !== null && !failed.has(key)
  const isLast = position.slide === story.slides.length - 1
  const stopped = paused || held || moving || hidden || ended
  const running = !stopped && (playsVideo || loaded.has(key) || failed.has(key))

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
      // Otherwise the first button gets a focus ring on every open.
      dialog.focus()
    }
    const onVisibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearTimeout(moveTimer.current)
    }
  }, [])

  useEffect(() => {
    if (isLast) onSeen(story)
  }, [isLast, onSeen, story])

  useEffect(() => {
    if (ended) endLinkRef.current?.focus()
  }, [ended])

  function restart() {
    elapsed.current = 0
    if (videoRef.current) videoRef.current.currentTime = 0
  }

  // Before the clock below starts, so a new slide never begins half way.
  useLayoutEffect(restart, [key])

  useEffect(() => {
    if (!running) return
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const video = playsVideo ? videoRef.current : null
      elapsed.current += now - last
      last = now
      const done = video
        ? video.currentTime / (video.duration || Infinity)
        : elapsed.current / IMAGE_MS
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, done)})`
      if (!video && done >= 1) next()
      else frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [running, key, playsVideo])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !playsVideo || stopped) return
    video.play().catch((error: Error) => {
      if (error.name !== 'NotAllowedError') return
      // The browser refuses sound, or (in battery saving) any automatic play.
      if (video.muted) setPaused(true)
      else setMuted(true)
    })
    return () => video.pause()
  }, [key, playsVideo, stopped, muted])

  const close = () => dialogRef.current?.close()

  function moveTrack(transform: string, animated: boolean) {
    const track = trackRef.current
    if (!track) return
    track.style.transition = animated ? `transform ${SWIPE_MS}ms ease-out` : 'none'
    track.style.transform = transform
  }

  /** Slide to a neighbour story, then make it the current one. */
  function goToStory(step: 1 | -1) {
    if (moving) return
    setMoving(true)
    moveTrack(`translateX(${step * 100}%)`, true)
    moveTimer.current = window.setTimeout(() => {
      flushSync(() => {
        setPosition((old) => ({ story: old.story + step, slide: 0 }))
        setMoving(false)
      })
      moveTrack('none', false)
    }, SWIPE_MS)
  }

  /** After the last story: the button to all stories, or the end. */
  function finish() {
    if (moreHref && !ended) setEnded(true)
    else close()
  }

  function next() {
    // On the end screen a quick extra tap must not close the button unseen.
    if (moving || ended) return
    if (!isLast) setPosition({ ...position, slide: position.slide + 1 })
    else if (position.story < stories.length - 1) goToStory(1)
    else finish()
  }

  function previous() {
    if (moving) return
    if (ended) {
      setEnded(false)
      // The focused button goes away; the arrow keys need the focus in here.
      dialogRef.current?.focus()
      restart()
    } else if (position.slide > 0) setPosition({ ...position, slide: position.slide - 1 })
    else if (position.story > 0) goToStory(-1)
    else restart()
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (moving || !event.isPrimary || event.button !== 0) return
    if ((event.target as Element).closest('a, button')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, axis: null }
    setHeld(true)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current
    if (!current || !event.isPrimary) return
    const x = event.clientX - current.x
    const y = event.clientY - current.y
    if (!current.axis) {
      if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE_START) return
      current.axis = Math.abs(x) > Math.abs(y) ? 'x' : 'y'
    }
    if (current.axis === 'x') {
      const hasNeighbour = x > 0 ? position.story < stories.length - 1 : position.story > 0
      moveTrack(`translateX(${hasNeighbour ? x : x / 4}px)`, false)
    } else {
      moveTrack(`translateY(${Math.max(0, y)}px)`, false)
    }
  }

  function endGesture(event: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const current = gesture.current
    if (!current || !event.isPrimary) return
    gesture.current = null
    setHeld(false)
    const x = event.clientX - current.x
    const y = event.clientY - current.y
    const box = event.currentTarget.getBoundingClientRect()
    const time = event.timeStamp - current.at

    if (!cancelled && current.axis === null) {
      if (time > TAP_MS) return
      if (event.clientX > box.right - box.width * BACK_ZONE) previous()
      else next()
      return
    }
    if (!cancelled && current.axis === 'y' && y > CLOSE_DISTANCE) return close()
    // Far enough, or short and quick.
    const swiped = Math.abs(x) > box.width * 0.25 || (Math.abs(x) > 30 && Math.abs(x) / time > 0.5)
    if (!cancelled && current.axis === 'x' && swiped) {
      if (x > 0 && position.story < stories.length - 1) return goToStory(1)
      if (x < 0 && position.story > 0 && !ended) return goToStory(-1)
      if (x > 0) finish()
      else if (ended) previous()
    }
    moveTrack('none', true)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') next()
    else if (event.key === 'ArrowRight') previous()
    else if (event.key === ' ' && !(event.target as Element).closest('a, button')) {
      setPaused((old) => !old)
    } else return
    event.preventDefault()
  }

  const mark = (add: typeof setLoaded) => (id: string) =>
    add((old) => (old.has(id) ? old : new Set(old).add(id)))

  return (
    <dialog
      ref={dialogRef}
      className="story-viewer"
      aria-label={`قصة: ${story.title}`}
      tabIndex={-1}
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <button type="button" className="story-arrow" aria-label="السابق" onClick={previous}>
        <ArrowLeftIcon className="story-arrow-back" />
      </button>
      <div
        className="story-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endGesture(event, false)}
        onPointerCancel={(event) => endGesture(event, true)}
        onDragStart={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div ref={trackRef} className="story-track">
          {[-1, 0, 1].map((offset) => {
            const item = stories[position.story + offset]
            if (!item) return null
            return (
              <StoryPanel
                key={item.id}
                story={item}
                offset={offset}
                slideIndex={offset === 0 ? position.slide : 0}
                covered={ended}
                muted={muted}
                failed={failed}
                videoRef={videoRef}
                barRef={barRef}
                onLoaded={mark(setLoaded)}
                onFailed={mark(setFailed)}
                onEnded={next}
                onClose={close}
              />
            )
          })}
        </div>
        {ended && moreHref ? (
          <div className="story-end">
            <p>شاهدت آخر القصص</p>
            <Link href={moreHref} className="story-link" ref={endLinkRef}>
              عرض كل القصص
            </Link>
          </div>
        ) : null}
        <div className="story-controls">
          {playsVideo && !ended ? (
            <button
              type="button"
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              onClick={() => setMuted(!muted)}
            >
              <VolumeIcon muted={muted} />
            </button>
          ) : null}
          {ended ? null : (
            <button
              type="button"
              aria-label={paused ? 'متابعة' : 'إيقاف مؤقت'}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <PlayIcon /> : <PauseIcon />}
            </button>
          )}
          <button type="button" aria-label="إغلاق" onClick={close}>
            <CloseIcon />
          </button>
        </div>
      </div>
      <button type="button" className="story-arrow" aria-label="التالي" onClick={next} disabled={ended}>
        <ArrowLeftIcon />
      </button>
    </dialog>
  )
}

function StoryPanel({
  story,
  offset,
  slideIndex,
  covered,
  muted,
  failed,
  videoRef,
  barRef,
  onLoaded,
  onFailed,
  onEnded,
  onClose,
}: {
  story: StoryView
  /** 0 is the story on screen; 1 waits on the left and -1 on the right. */
  offset: number
  slideIndex: number
  /** The end screen is over the story. */
  covered: boolean
  muted: boolean
  failed: ReadonlySet<string>
  videoRef: RefObject<HTMLVideoElement | null>
  barRef: RefObject<HTMLSpanElement | null>
  onLoaded: (key: string) => void
  onFailed: (key: string) => void
  onEnded: () => void
  onClose: () => void
}) {
  const active = offset === 0
  const { author } = story
  const current = story.slides[slideIndex]
  return (
    <article
      className="story-panel"
      style={{ transform: `translateX(${offset * -100}%)` }}
      inert={!active || covered}
    >
      {/* The next slide is loaded behind the current one, so it shows at once. */}
      {story.slides.slice(slideIndex, slideIndex + (active ? 2 : 1)).map((slide, index) => {
        const key = slideKey(story, slide)
        const showing = index === 0
        return (
          <div key={slide.id} className="story-media" data-showing={showing || undefined}>
            {slide.backdrop ? (
              <img src={slide.backdrop} alt="" className="story-backdrop" />
            ) : null}
            {slide.video && !failed.has(key) ? (
              <video
                ref={active && showing ? videoRef : undefined}
                src={slide.video}
                poster={slide.image?.src}
                muted={muted}
                playsInline
                preload={active && showing ? 'auto' : 'metadata'}
                aria-label={slide.caption || story.title}
                onEnded={onEnded}
                onError={() => onFailed(key)}
              />
            ) : slide.image ? (
              <Image
                src={slide.image.src}
                alt={slide.image.alt}
                width={slide.image.width}
                height={slide.image.height}
                sizes="(min-width: 768px) 30rem, 100vw"
                loading="eager"
                onLoad={() => onLoaded(key)}
                onError={() => onFailed(key)}
              />
            ) : (
              <p className="story-error">تعذّر تشغيل الفيديو.</p>
            )}
          </div>
        )
      })}

      <header className="story-head">
        <div className="story-bars" aria-hidden="true">
          {story.slides.map((slide, index) => (
            <span key={slide.id} className="story-bar">
              <span
                // A new element for each slide drops the width set by the clock.
                key={index === slideIndex ? 'current' : 'still'}
                ref={active && index === slideIndex ? barRef : undefined}
                data-full={index < slideIndex || undefined}
              />
            </span>
          ))}
        </div>
        <div className="story-byline">
          {author?.avatar ? (
            <Image
              src={author.avatar.src}
              alt=""
              width={author.avatar.width}
              height={author.avatar.height}
              sizes="40px"
            />
          ) : null}
          <div>
            <h2 dir="auto">{story.title}</h2>
            <p>
              {author ? (
                <>
                  {author.href ? <Link href={author.href}>{author.name}</Link> : author.name}
                  {' · '}
                </>
              ) : null}
              {story.time}
            </p>
          </div>
        </div>
      </header>

      {current.caption || current.url ? (
        <footer className="story-foot">
          {current.caption ? (
            <p dir="auto" aria-live={active ? 'polite' : undefined}>
              {current.caption}
            </p>
          ) : null}
          {current.url ? <StoryLink url={current.url} onOpen={onClose} /> : null}
        </footer>
      ) : null}
    </article>
  )
}

function StoryLink({ url, onOpen }: { url: string; onOpen: () => void }) {
  return url.startsWith('/') ? (
    // An article opens over this page, so the story must not play on behind it.
    <Link href={url} className="story-link" onNavigate={onOpen}>
      اقرأ المزيد
    </Link>
  ) : (
    <a href={url} className="story-link" target="_blank" rel="noopener noreferrer">
      اقرأ المزيد
    </a>
  )
}
