'use client'

import Image from 'next/image'
import { useState } from 'react'

import type { ParsedVideo } from '@/lib/video'
import { CloseIcon, PlayIcon } from './icons'

type Poster = {
  src: string
  width: number
  height: number
  alt: string
}

/**
 * Click-to-play facade: external privacy-enhanced embeds or direct video files
 * load only after a reader asks for them. Keeps the article fast and avoids
 * third-party requests until playback is intentional.
 */
export function VideoPlayer({
  video,
  title,
  poster,
  priority = false,
}: {
  video: ParsedVideo
  title: string
  poster: Poster | null
  priority?: boolean
}) {
  const [active, setActive] = useState(false)

  if (active) {
    return (
      <div className="video-frame video-frame-active">
        {video.provider === 'direct' ? (
          <video
            className="video-player"
            controls
            autoPlay
            playsInline
            preload="metadata"
            poster={poster?.src}
            aria-label={title}
          >
            <source src={video.sourceUrl} type={video.mimeType} />
            متصفحك لا يدعم تشغيل الفيديو.
          </video>
        ) : (
          <iframe
            className="video-player"
            src={video.embedUrl}
            title={title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
        <button
          type="button"
          className="video-close"
          onClick={() => setActive(false)}
          aria-label="إغلاق الفيديو"
        >
          <CloseIcon />
        </button>
      </div>
    )
  }

  return (
    <div className="video-frame video-frame-facade">
      {poster ? (
        <Image
          src={poster.src}
          alt={poster.alt}
          width={poster.width}
          height={poster.height}
          sizes="(max-width: 900px) 100vw, 1080px"
          className="video-poster"
          priority={priority}
        />
      ) : (
        <span className="video-facade-fallback" aria-hidden="true" />
      )}
      <div className="video-facade-overlay">
        <button
          type="button"
          className="video-play"
          onClick={() => setActive(true)}
          aria-label={`تشغيل الفيديو: ${title}`}
        >
          <PlayIcon />
          <span>تشغيل الفيديو</span>
        </button>
        <p className="video-facade-title" dir="auto">
          {title}
        </p>
      </div>
    </div>
  )
}
