import Image from 'next/image'

import { PlayIcon } from './icons'

export type VideoPoster = {
  src: string
  width: number
  height: number
  alt: string
}

export function VideoPosterImage({
  poster,
  priority = false,
}: {
  poster: VideoPoster
  priority?: boolean
}) {
  return (
    <Image
      src={poster.src}
      alt={poster.alt}
      width={poster.width}
      height={poster.height}
      sizes="(max-width: 800px) 100vw, 768px"
      className="video-poster"
      priority={priority}
    />
  )
}

/** Cover shown before playback. The whole surface is one play button. */
export function VideoFacade({
  title,
  heading,
  chip,
  onPlay,
}: {
  /** Accessible name of the video. */
  title: string
  /** Visible title, only when the editor gave the video its own. */
  heading?: string | null
  /** Duration or provider name. */
  chip?: string | null
  onPlay: () => void
}) {
  return (
    <button
      type="button"
      className="video-facade"
      onClick={onPlay}
      aria-label={`تشغيل الفيديو: ${title}`}
    >
      <span className="video-big-play">
        <PlayIcon />
      </span>
      <span className="video-facade-foot">
        <span className="video-facade-copy">
          <span className="video-facade-label">شاهد الفيديو</span>
          {heading ? (
            <span className="video-facade-title" dir="auto">
              {heading}
            </span>
          ) : null}
        </span>
        {chip ? (
          <span className="video-chip" dir="ltr">
            {chip}
          </span>
        ) : null}
      </span>
    </button>
  )
}
