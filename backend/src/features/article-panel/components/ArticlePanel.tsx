'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

import { CloseIcon } from '@/components/icons'

/** Same as the closing transition in globals.css. */
const CLOSE_MS = 220
/** Pixels the panel is pulled down before letting go closes it. */
const CLOSE_DISTANCE = 110
/** Same as the breakpoint in globals.css: from here the panel stands on the left. */
const SIDE_PANEL = '(min-width: 900px)'

/**
 * An article over the current page: from the bottom on phones, on the left on
 * big screens. The address is the article's own, so closing means going back.
 */
export function ArticlePanel({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  // Next.js keeps the last panel in place when the reader goes on to a page
  // that is not an article.
  if (!pathname.startsWith('/article/')) return null
  return (
    <NoPageScroll>
      <PanelDialog pathname={pathname}>{children}</PanelDialog>
    </NoPageScroll>
  )
}

/**
 * After a click Next.js scrolls the page to the new content. It skips content
 * without a box of its own, so the page behind the panel keeps its place. The
 * panel, its loading state and the article each need this.
 */
export function NoPageScroll({ children }: { children: ReactNode }) {
  return <div className="article-panel-scope">{children}</div>
}

function PanelDialog({ pathname, children }: { pathname: string; children: ReactNode }) {
  const router = useRouter()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const pull = useRef<{ y: number; at: number } | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  // Also when an article inside the panel leads to another one.
  useEffect(() => {
    bodyRef.current?.scrollTo(0, 0)
    // Arrow keys scroll the story, and no button gets a focus ring.
    bodyRef.current?.focus()
  }, [pathname])

  function close() {
    const dialog = dialogRef.current
    if (!dialog || closing.current) return
    closing.current = true
    dialog.style.transform = ''
    dialog.classList.remove('is-pulled')
    dialog.classList.add('is-closing')
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => router.back(), still ? 0 : CLOSE_MS)
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0 || closing.current) return
    if ((event.target as Element).closest('a, button')) return
    if (window.matchMedia(SIDE_PANEL).matches) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pull.current = { y: event.clientY, at: event.timeStamp }
    dialogRef.current?.classList.add('is-pulled')
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!pull.current || !dialogRef.current) return
    const distance = Math.max(0, event.clientY - pull.current.y)
    dialogRef.current.style.transform = `translateY(${distance}px)`
  }

  function endPull(event: PointerEvent<HTMLElement>, cancelled: boolean) {
    const start = pull.current
    const dialog = dialogRef.current
    if (!start || !dialog) return
    pull.current = null
    const distance = event.clientY - start.y
    const quick = distance > 30 && distance / (event.timeStamp - start.at) > 0.5
    if (!cancelled && (distance > CLOSE_DISTANCE || quick)) return close()
    dialog.classList.remove('is-pulled')
    dialog.style.transform = ''
  }

  return (
    <dialog
      ref={dialogRef}
      className="article-panel"
      aria-label="قراءة المقال"
      onCancel={(event) => {
        // A cancelled file picker or video inside must not close the panel.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        close()
      }}
      // The browser may close it by itself when Escape is pressed twice.
      onClose={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      onClick={(event) => {
        // The dialog has no padding, so only the backdrop is the dialog itself.
        if (event.target === event.currentTarget) close()
      }}
    >
      <div
        className="article-panel-head"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endPull(event, false)}
        onPointerCancel={(event) => endPull(event, true)}
      >
        <button type="button" className="article-panel-close" aria-label="إغلاق" onClick={close}>
          <CloseIcon />
        </button>
      </div>
      <div className="article-panel-body" ref={bodyRef} tabIndex={-1}>
        {children}
      </div>
      <div className="article-panel-foot">
        {/* A plain link: the address is already the article's, so only a real
            page load opens the full page. */}
        <a href={pathname} className="btn btn-primary">
          فتح صفحة المقال كاملة
        </a>
      </div>
    </dialog>
  )
}
