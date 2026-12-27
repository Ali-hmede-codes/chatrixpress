'use client'

import { useState } from 'react'

import type { ParsedVideo } from '@/lib/video'
import { DirectVideoPlayer } from './DirectVideoPlayer'
import { CloseIcon } from './icons'
import { VideoFacade, VideoPosterImage, type VideoPoster } from './VideoFacade'

type EmbedVideo = Extract<ParsedVideo, { provider: 'youtube' | 'vimeo' }>

type PlayerProps = {
  title: string
  heading?: string | null
  poster: VideoPoster | null
  priority?: boolean
}

/**
 * Article video player. Video files use our own controls; YouTube and Vimeo
 * share the same cover and load their privacy-enhanced iframe only after the
 * reader asks for it, so nothing is requested from them before that.
 */
export function VideoPlayer({ video, ...props }: PlayerProps & { video: ParsedVideo }) {
  return video.provider === 'direct' ? (
    <DirectVideoPlayer sourceUrl={video.sourceUrl} {...props} />
  ) : (
    <EmbedPlayer video={video} {...props} />
  )
}

function EmbedPlayer({
  video,
  title,
  heading,
  poster,
  priority,
}: PlayerProps & { video: EmbedVideo }) {
  const [active, setActive] = useState(false)

  if (active) {
    return (
      <>
        <div className="video-frame video-frame-active">
          <iframe
            className="video-player"
            src={video.embedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        {/* Below the frame, so it never covers the provider's own controls. */}
        <button type="button" className="video-close" onClick={() => setActive(false)}>
          <CloseIcon />
          إغلاق الفيديو
        </button>
      </>
    )
  }

  return (
    <div className="video-frame video-frame-facade">
      {poster ? (
        <VideoPosterImage poster={poster} priority={priority} />
      ) : (
        <span className="video-facade-fallback" aria-hidden="true" />
      )}
      <VideoFacade
        title={title}
        heading={heading}
        chip={video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}
        onPlay={() => setActive(true)}
      />
    </div>
  )
}
