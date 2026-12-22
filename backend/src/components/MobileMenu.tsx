'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { CaretDownIcon, CloseIcon, MenuIcon, SearchIcon } from './icons'

export type NavItem = {
  label: string
  url?: string
  newTab?: boolean | null
  children?: NavItem[]
}

function isExternalUrl(url: string | undefined): boolean {
  if (!url) return false
  return /^https?:\/\//i.test(url) || url.startsWith('//')
}

function MobileMenuLink({
  item,
  onNavigate,
}: {
  item: NavItem
  onNavigate: () => void
}) {
  if (!item.url) return null
  if (isExternalUrl(item.url)) {
    return (
      <a
        href={item.url}
        {...(item.newTab
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : { rel: 'noopener noreferrer' })}
        onClick={onNavigate}
        dir="auto"
      >
        {item.label}
      </a>
    )
  }
  return (
    <Link
      href={item.url}
      {...(item.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      onClick={onNavigate}
      dir="auto"
    >
      {item.label}
    </Link>
  )
}

function MobileMenuItem({
  item,
  onNavigate,
}: {
  item: NavItem
  onNavigate: () => void
}) {
  const children = (item.children ?? []).filter(Boolean)
  if (children.length === 0) {
    return (
      <li>
        <MobileMenuLink item={item} onNavigate={onNavigate} />
      </li>
    )
  }
  const nested: NavItem[] = [
    ...(item.url
      ? [{ label: `كل ${item.label}`, url: item.url, newTab: item.newTab }]
      : []),
    ...children,
  ]
  return (
    <li>
      <details className="mobile-menu-group">
        <summary className="mobile-menu-group__summary">
          <span dir="auto">{item.label}</span>
          <CaretDownIcon className="mobile-menu-chevron" />
        </summary>
        <ul className="mobile-menu-sub">
          {nested.map((child, index) => (
            <MobileMenuItem
              key={`${child.url ?? 'group'}-${child.label}-${index}`}
              item={child}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </details>
    </li>
  )
}

/**
 * Accessible mobile navigation dialog (docs/06 4.1, 8): opens as a full-screen
 * sheet with dir="rtl", traps Tab focus inside, closes on Escape or backdrop,
 * and returns focus to the trigger button.
 */
export function MobileMenu({ items, searchHref }: { items: NavItem[]; searchHref: string | null }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const previousFocus = triggerRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const getFocusable = (): HTMLElement[] => {
      const panel = panelRef.current
      if (!panel) return []
      return Array.from(
        panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary'),
      ).filter((el) => el.getAttribute('aria-hidden') !== 'true')
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const focusable = getFocusable()
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !panelRef.current?.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [open])

  return (
    <div className="mobile-menu-shell">
      <button
        ref={triggerRef}
        type="button"
        className="header-action mobile-menu-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="mobile-nav-dialog"
        aria-label="فتح قائمة التنقل"
        onClick={() => setOpen(true)}
      >
        <MenuIcon />
      </button>
      {open ? (
        <div
          id="mobile-nav-dialog"
          ref={panelRef}
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة التنقل"
          className="mobile-menu-overlay"
        >
          <div className="mobile-menu-top">
            <span className="mobile-menu-heading">القائمة</span>
            <button
              ref={closeRef}
              type="button"
              className="icon-button"
              onClick={() => setOpen(false)}
              aria-label="إغلاق القائمة"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="mobile-menu-body">
            <nav aria-label="التنقل في الهاتف">
              <ul className="mobile-menu-list">
                {items.map((item, index) => (
                  <MobileMenuItem
                    key={`${item.url ?? 'group'}-${item.label}-${index}`}
                    item={item}
                    onNavigate={() => setOpen(false)}
                  />
                ))}
              </ul>
            </nav>
            {searchHref ? (
              <Link href={searchHref} onClick={() => setOpen(false)} className="mobile-menu-search">
                <SearchIcon />
                <span>البحث في الموقع</span>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
