'use client'

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'

import { formatVideoTime } from '@/lib/video'
import {
  FullscreenIcon,
  PauseIcon,
  PictureInPictureIcon,
  PlayIcon,
  ReplayIcon,
  SkipTenIcon,
  VolumeIcon,
} from './icons'
import { VideoFacade, VideoPosterImage, type VideoPoster } from './VideoFacade'

const SPEEDS = [1, 1.25, 1.5, 2, 0.75]
const HIDE_CONTROLS_MS = 2600

/** iPhone Safari can only put the video element itself in full screen. */
type IosVideoElement = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

/** Player for uploaded files and direct MP4/WebM/Ogg links. */
export function DirectVideoPlayer({
  sourceUrl,
  title,
  heading,
  poster,
  priority,
}: {
  sourceUrl: string
  title: string
  heading?: string | null
  poster: VideoPoster | null
  priority?: boolean
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pointerType = useRef('mouse')

  const [started, setStarted] = useState(false)
  const [shownFrame, setShownFrame] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [idle, setIdle] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [portrait, setPortrait] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [canPip, setCanPip] = useState(false)

  // Our own uploads may load their length and first frame before playback.
  // Other hosts get no request until the reader presses play.
  const ownFile = sourceUrl.startsWith('/')

  function readMetadata() {
    const video = videoRef.current
    if (!video || video.readyState < 1) return
    setDuration(Number.isFinite(video.duration) ? video.duration : 0)
    setPortrait(video.videoHeight > video.videoWidth)
  }

  useEffect(() => {
    // Metadata can arrive before React attaches its listeners.
    readMetadata()
    setCanPip(Boolean(document.pictureInPictureEnabled))
    const onFullscreen = () =>
      setFullscreen(
        document.fullscreenElement !== null && document.fullscreenElement === frameRef.current,
      )
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen)
      clearTimeout(hideTimer.current)
    }
  }, [])

  function showControls() {
    setIdle(false)
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setIdle(true), HIDE_CONTROLS_MS)
  }

  function play() {
    const video = videoRef.current
    if (!video) return
    setFailed(false)
    if (video.error) video.load()
    video.play().catch((error: unknown) => {
      // Pausing right after play is normal; a blocked play just stays paused.
      if (error instanceof DOMException && error.name === 'NotSupportedError') setFailed(true)
      setWaiting(false)
    })
  }

  function start() {
    setStarted(true)
    setWaiting(true)
    play()
    // The cover button is about to go away; keep keyboard focus in the player.
    frameRef.current?.focus({ preventScroll: true })
  }

  function togglePlay() {
    const video = videoRef.current
    if (!video) return
    if (video.paused || video.ended) play()
    else video.pause()
    showControls()
  }

  function seekTo(seconds: number) {
    const video = videoRef.current
    if (!video || !duration) return
    const target = Math.min(Math.max(seconds, 0), duration)
    video.currentTime = target
    setTime(target)
    showControls()
  }

  function skip(seconds: number) {
    seekTo((videoRef.current?.currentTime ?? 0) + seconds)
  }

  function changeVolume(value: number) {
    const video = videoRef.current
    if (!video) return
    video.volume = value
    video.muted = value === 0
  }

  function toggleMute() {
    const video = videoRef.current
    if (!video) return
    if (video.volume === 0) video.volume = 1
    video.muted = !(video.muted || volume === 0)
  }

  function nextSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    if (videoRef.current) videoRef.current.playbackRate = next
    setSpeed(next)
  }

  function toggleFullscreen() {
    const frame = frameRef.current
    const video = videoRef.current as IosVideoElement | null
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (frame?.requestFullscreen) frame.requestFullscreen().catch(() => {})
    else video?.webkitEnterFullscreen?.()
  }

  function togglePip() {
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {})
    else videoRef.current?.requestPictureInPicture().catch(() => {})
  }

  function onSurfaceClick() {
    // A tap first brings the controls back; a mouse click plays or pauses.
    if (pointerType.current === 'mouse') togglePlay()
    else if (idle) showControls()
    else setIdle(true)
  }

  function onPointerMove(event: PointerEvent) {
    if (started && event.pointerType === 'mouse') showControls()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!started || failed || event.ctrlKey || event.metaKey || event.altKey) return
    showControls()
    const target = event.target as HTMLElement
    const onVolume = target.classList.contains('video-volume')
    switch (event.key) {
      case ' ':
        // Space already presses a focused button.
        if (target instanceof HTMLButtonElement) return
        togglePlay()
        break
      case 'ArrowLeft':
      case 'ArrowRight':
        if (onVolume) return
        skip(event.key === 'ArrowRight' ? 5 : -5)
        break
      default:
        // `code` keeps the letter keys working on an Arabic keyboard.
        if (event.code === 'KeyK') togglePlay()
        else if (event.code === 'KeyM') toggleMute()
        else if (event.code === 'KeyF') toggleFullscreen()
        else return
    }
    event.preventDefault()
  }

  const silent = muted || volume === 0
  const progress = duration ? (time / duration) * 100 : 0
  const playLabel = ended ? 'إعادة التشغيل' : playing ? 'إيقاف مؤقت' : 'تشغيل'
  const PlayStateIcon = ended ? ReplayIcon : playing ? PauseIcon : PlayIcon
  const className = [
    'video-frame',
    started ? 'video-frame-active' : 'video-frame-facade',
    started && portrait ? 'video-frame-portrait' : '',
    started && playing && idle ? 'video-frame-idle' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      ref={frameRef}
      className={className}
      role="group"
      aria-label={`مشغّل الفيديو: ${title}`}
      tabIndex={-1}
      onPointerDown={(event) => {
        pointerType.current = event.pointerType
      }}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      <video
        ref={videoRef}
        className="video-player"
        // The fragment makes iPhone Safari paint a first frame as the cover.
        src={ownFile && !poster ? `${sourceUrl}#t=0.1` : sourceUrl}
        preload={ownFile ? 'metadata' : 'none'}
        playsInline
        aria-label={title}
        onClick={started ? onSurfaceClick : undefined}
        onLoadedMetadata={readMetadata}
        onDurationChange={readMetadata}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onProgress={(event) => {
          const { buffered: ranges, duration: length } = event.currentTarget
          if (ranges.length && Number.isFinite(length)) {
            setBuffered((ranges.end(ranges.length - 1) / length) * 100)
          }
        }}
        onPlay={(event) => {
          setPlaying(true)
          setEnded(false)
          showControls()
          // One video at a time when the story has several.
          for (const other of document.querySelectorAll<HTMLVideoElement>('video.video-player')) {
            if (other !== event.currentTarget) other.pause()
          }
        }}
        onPlaying={() => {
          setWaiting(false)
          setShownFrame(true)
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setEnded(true)}
        onSeeking={() => setEnded(false)}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onVolumeChange={(event) => {
          setVolume(event.currentTarget.volume)
          setMuted(event.currentTarget.muted)
        }}
        onError={() => {
          setFailed(true)
          setWaiting(false)
          setPlaying(false)
        }}
      />

      {shownFrame ? null : poster ? (
        <VideoPosterImage poster={poster} priority={priority} />
      ) : ownFile && !failed ? null : (
        <span className="video-facade-fallback" aria-hidden="true" />
      )}

      {!started ? (
        <VideoFacade
          title={title}
          heading={heading}
          chip={duration ? formatVideoTime(duration) : null}
          onPlay={start}
        />
      ) : failed ? (
        <div className="video-message" role="alert">
          <p>تعذّر تشغيل الفيديو.</p>
          <button type="button" className="video-retry" onClick={start}>
            <ReplayIcon />
            إعادة المحاولة
          </button>
        </div>
      ) : (
        <>
          {heading ? (
            <p className="video-top" dir="auto">
              {heading}
            </p>
          ) : null}

          {waiting ? (
            <span className="video-spinner" role="status" aria-label="جارٍ تحميل الفيديو" />
          ) : (
            <button
              type="button"
              className={
                playing ? 'video-big-play video-big-play-touch' : 'video-big-play'
              }
              onClick={togglePlay}
              aria-label={playLabel}
              // The control bar has the same button in the tab order.
              tabIndex={-1}
            >
              <PlayStateIcon />
            </button>
          )}

          {/* Playback runs left to right in Arabic players too. */}
          <div className="video-controls" dir="ltr">
            <input
              type="range"
              className="video-range video-seek"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(time, duration || 1)}
              disabled={!duration}
              onChange={(event) => seekTo(Number(event.currentTarget.value))}
              aria-label="موضع التشغيل"
              aria-valuetext={`${formatVideoTime(time)} من ${formatVideoTime(duration)}`}
              style={
                { '--fill': `${progress}%`, '--buffered': `${buffered}%` } as CSSProperties
              }
            />
            <div className="video-buttons">
              <button
                type="button"
                className="video-button"
                onClick={togglePlay}
                aria-label={playLabel}
                title={playLabel}
              >
                <PlayStateIcon />
              </button>
              <button
                type="button"
                className="video-button video-button-skip"
                onClick={() => skip(-10)}
                disabled={!duration}
                aria-label="رجوع 10 ثوانٍ"
                title="رجوع 10 ثوانٍ"
              >
                <SkipTenIcon />
              </button>
              <button
                type="button"
                className="video-button video-button-skip"
                onClick={() => skip(10)}
                disabled={!duration}
                aria-label="تقديم 10 ثوانٍ"
                title="تقديم 10 ثوانٍ"
              >
                <SkipTenIcon forward />
              </button>
              <button
                type="button"
                className="video-button"
                onClick={toggleMute}
                aria-label={silent ? 'تشغيل الصوت' : 'كتم الصوت'}
                title={silent ? 'تشغيل الصوت' : 'كتم الصوت'}
              >
                <VolumeIcon muted={silent} />
              </button>
              <input
                type="range"
                className="video-range video-volume"
                min={0}
                max={1}
                step={0.05}
                value={silent ? 0 : volume}
                onChange={(event) => changeVolume(Number(event.currentTarget.value))}
                aria-label="مستوى الصوت"
                aria-valuetext={`${Math.round((silent ? 0 : volume) * 100)}%`}
                style={{ '--fill': `${(silent ? 0 : volume) * 100}%` } as CSSProperties}
              />
              <span className="video-time">
                {formatVideoTime(time)}
                {duration ? <span> / {formatVideoTime(duration)}</span> : null}
              </span>
              <button
                type="button"
                className="video-button video-button-speed"
                onClick={nextSpeed}
                aria-label={`سرعة التشغيل: ${speed}`}
                title="سرعة التشغيل"
              >
                {speed}×
              </button>
              {canPip ? (
                <button
                  type="button"
                  className="video-button video-button-pip"
                  onClick={togglePip}
                  aria-label="نافذة عائمة"
                  title="نافذة عائمة"
                >
                  <PictureInPictureIcon />
                </button>
              ) : null}
              <button
                type="button"
                className="video-button"
                onClick={toggleFullscreen}
                aria-label={fullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                title={fullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
              >
                <FullscreenIcon exit={fullscreen} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
