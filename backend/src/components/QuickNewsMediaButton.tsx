'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import type { ParsedVideo } from '@/lib/video'
import { CloseIcon } from './icons'
import type { ResolvedMediaImage } from './MediaImage'
import { VideoPlayer } from './VideoPlayer'

export type QuickNewsMediaView = {
  title: string
  breaking: boolean
  content:
    | { type: 'image'; image: ResolvedMediaImage }
    | { type: 'video'; video: ParsedVideo }
}

/** Opens the image or video of a quick headline over the page. */
export function QuickNewsMediaButton({
  view,
  className,
  tabIndex,
  label,
  children,
}: {
  view: QuickNewsMediaView
  className: string
  tabIndex?: number
  /** Needed when the children have no text of their own. */
  label?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className={className}
        tabIndex={tabIndex}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      {open
        ? createPortal(<MediaDialog view={view} onClose={() => setOpen(false)} />, document.body)
        : null}
    </>
  )
}

function MediaDialog({ view, onClose }: { view: QuickNewsMediaView; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { content, title } = view

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="quick-media-dialog"
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        // The dialog has no padding, so only the backdrop is the dialog itself.
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <div className="quick-media-dialog-body">
        <div className="quick-media-dialog-head">
          <p className="quick-media-dialog-title" dir="auto">
            {view.breaking ? <span className="news-ticker-flag">عاجل </span> : null}
            {title}
          </p>
          <button
            type="button"
            className="quick-media-dialog-close"
            aria-label="إغلاق"
            onClick={() => ref.current?.close()}
          >
            <CloseIcon />
          </button>
        </div>
        {content.type === 'image' ? (
          <Image
            src={content.image.src}
            alt={content.image.alt}
            width={content.image.width}
            height={content.image.height}
            sizes="(max-width: 900px) 100vw, 860px"
            className="quick-media-dialog-image"
          />
        ) : (
          <VideoPlayer video={content.video} title={title} poster={null} />
        )}
      </div>
    </dialog>
  )
}
