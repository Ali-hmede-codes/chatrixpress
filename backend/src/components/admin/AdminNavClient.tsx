'use client'

import {
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  FileText,
  House,
  LogOut,
  Menu,
  Plus,
  Radio,
  UserRound,
  X,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Link, useNav, useRouteTransition } from '@payloadcms/ui'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { isSettingsPath, SETTINGS_HREF } from './settings-links'

export type AdminNavRole = 'admin' | 'author'

export type AdminNavLink = {
  href: string
  label: string
  /** Doubles as the element id that picks the icon in admin-shell.css. */
  iconId?: string
}

export type AdminNavGroup = {
  label?: string
  links: AdminNavLink[]
}

export type AdminNavClientProps = {
  brandName: string
  panelLabel: string
  siteHref: string
  role: AdminNavRole
  userName: string
  profileHref: string
  groups: AdminNavGroup[]
}

const ARTICLES_HREF = '/admin/collections/articles'
const CREATE_HREF = `${ARTICLES_HREF}/create`
const BREAKING_HREF = '/admin/globals/breaking-news'

const COLLAPSED_KEY = 'cp-admin-nav-collapsed'
const COLLAPSED_EVENT = 'cp-admin-nav-collapsed-change'

function subscribeCollapsed(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(COLLAPSED_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(COLLAPSED_EVENT, onChange)
  }
}

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function writeCollapsed(next: boolean) {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
  } catch {
    // Storage can be blocked; the menu then simply stays expanded.
  }
  window.dispatchEvent(new Event(COLLAPSED_EVENT))
}

function isActivePath(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin' || pathname === '/admin/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * Admin navigation for every screen size (see admin-shell.css):
 * - 1024px and up: a sidebar that is always visible and can shrink to icons;
 * - below 1024px: the same menu as a drawer;
 * - below 768px: a sheet of large buttons, plus a bottom tab bar with the daily
 *   destinations.
 */
export function AdminNavClient({
  brandName,
  panelLabel,
  siteHref,
  role,
  userName,
  profileHref,
  groups,
}: AdminNavClientProps) {
  const pathname = usePathname() || '/admin'
  const { hydrated, navOpen, setNavOpen } = useNav()
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false)
  const { isTransitioning } = useRouteTransition()
  // Lights up the clicked entry at once, before its page is there.
  const [clicked, setClicked] = useState('')
  const isPending = (href: string) => isTransitioning && clicked === href
  const closeRef = useRef<HTMLButtonElement>(null)
  const navRef = useRef<HTMLElement>(null)

  // Payload's stored preference may start as "open"; wait for hydration so the
  // drawer never flashes over the page on phones.
  const drawerOpen = hydrated && navOpen
  const homeHref = role === 'admin' ? '/admin' : ARTICLES_HREF
  const roleLabel = role === 'admin' ? 'مدير التحرير' : 'محرر'

  useEffect(() => {
    if (!drawerOpen || !window.matchMedia('(max-width: 1023px)').matches) return
    const previous = document.activeElement
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [drawerOpen, setNavOpen])

  // Keep the current page visible in a menu taller than the screen.
  useEffect(() => {
    navRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [pathname, drawerOpen])

  const closeDrawer = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) setNavOpen(false)
  }

  // A settings screen with no entry of its own lights up «كل الإعدادات».
  const hasOwnEntry = groups.some((group) =>
    group.links.some((link) => link.href !== '/admin' && isActivePath(pathname, link.href)),
  )
  const isCurrent = (href: string) =>
    isActivePath(pathname, href) ||
    (href === SETTINGS_HREF && !hasOwnEntry && isSettingsPath(pathname))

  const isCreating = isActivePath(pathname, CREATE_HREF)
  const tabs =
    role === 'admin'
      ? [
          { href: '/admin', label: 'الرئيسية', icon: House },
          { href: ARTICLES_HREF, label: 'المقالات', icon: FileText },
          { href: CREATE_HREF, label: 'مقال جديد', icon: Plus, primary: true },
          { href: BREAKING_HREF, label: 'عاجل', icon: Radio },
        ]
      : [
          { href: ARTICLES_HREF, label: 'المقالات', icon: FileText },
          { href: BREAKING_HREF, label: 'عاجل', icon: Radio },
          { href: CREATE_HREF, label: 'مقال جديد', icon: Plus, primary: true },
          { href: profileHref, label: 'ملفي', icon: UserRound },
        ]

  return (
    <>
      <button
        type="button"
        className="cp-nav-scrim"
        data-open={drawerOpen}
        aria-label="إغلاق القائمة"
        tabIndex={-1}
        onClick={() => setNavOpen(false)}
      />

      <aside className="cp-nav" id="cp-nav" data-open={drawerOpen} data-collapsed={collapsed}>
        <div className="cp-nav__head">
          <Link href={homeHref} className="cp-nav__brand" prefetch={false} onClick={closeDrawer}>
            <span className="cp-nav__mark" aria-hidden="true">
              {Array.from(brandName.trim())[0] || 'C'}
            </span>
            <span className="cp-nav__brand-copy">
              <strong dir="auto">{brandName}</strong>
              <small>{panelLabel}</small>
            </span>
          </Link>
          <button
            ref={closeRef}
            type="button"
            className="cp-nav__close"
            aria-label="إغلاق القائمة"
            onClick={() => setNavOpen(false)}
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <Link
          href={CREATE_HREF}
          className="cp-nav__new"
          prefetch={false}
          onClick={closeDrawer}
          title={collapsed ? 'مقال جديد' : undefined}
        >
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          <span className="cp-nav__text">مقال جديد</span>
        </Link>

        <nav ref={navRef} className="cp-nav__nav" aria-label="أقسام لوحة التحكم">
          {groups.map((group, groupIndex) => (
            <div className="cp-nav__group" key={`${group.label || 'main'}-${groupIndex}`}>
              {group.label ? <p className="cp-nav__group-label">{group.label}</p> : null}
              {group.links.map((link) => {
                const active = isCurrent(link.href)
                return (
                  <Link
                    key={link.href}
                    id={link.iconId}
                    href={link.href}
                    prefetch={false}
                    onClick={() => {
                      setClicked(link.href)
                      closeDrawer()
                    }}
                    aria-current={active ? 'page' : undefined}
                    data-pending={isPending(link.href)}
                    className="cp-nav__link"
                    title={collapsed ? link.label : undefined}
                  >
                    <span className="cp-nav__text">{link.label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="cp-nav__foot">
          <Link
            href={siteHref}
            className="cp-nav__util"
            target="_blank"
            rel="noopener noreferrer"
            title={collapsed ? 'فتح الموقع' : undefined}
          >
            <ExternalLink size={17} strokeWidth={1.9} aria-hidden="true" />
            <span className="cp-nav__text">فتح الموقع</span>
          </Link>
          <button
            type="button"
            className="cp-nav__util cp-nav__collapse"
            aria-expanded={!collapsed}
            aria-controls="cp-nav"
            aria-label={collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
            title={collapsed ? 'توسيع القائمة' : undefined}
            onClick={() => writeCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronsLeft size={17} strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <ChevronsRight size={17} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span className="cp-nav__text">تصغير القائمة</span>
          </button>
          <div className="cp-nav__user">
            <Link
              href={profileHref}
              className="cp-nav__profile"
              prefetch={false}
              onClick={closeDrawer}
              title={collapsed ? userName || 'حسابي' : undefined}
            >
              <span className="cp-nav__avatar" aria-hidden="true">
                <UserRound size={17} strokeWidth={1.9} />
              </span>
              <span className="cp-nav__user-copy">
                <strong dir="auto">{userName || 'حساب التحرير'}</strong>
                <small>{roleLabel}</small>
              </span>
            </Link>
            {/*
              Deliberately a plain anchor, not next/link: logout is an auth
              boundary. The client router can retain the previous role's admin
              layout/RSC payload after a soft navigation, leaving an admin's
              tabs visible after signing in as an author until a refresh.
            */}
            <a
              href="/admin/logout"
              className="cp-nav__logout"
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut size={17} strokeWidth={1.9} aria-hidden="true" />
            </a>
          </div>
        </div>
      </aside>

      <nav className="cp-tabbar" aria-label="تنقل سريع">
        {tabs.map((tab) => {
          const Icon = tab.icon
          // "New article" lives under the articles path; light up only one tab.
          const active =
            isActivePath(pathname, tab.href) && !(tab.href === ARTICLES_HREF && isCreating)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={false}
              onClick={() => setClicked(tab.href)}
              aria-current={active ? 'page' : undefined}
              data-pending={isPending(tab.href)}
              className={`cp-tabbar__item${tab.primary ? ' cp-tabbar__item--primary' : ''}`}
            >
              <span className="cp-tabbar__icon" aria-hidden="true">
                <Icon size={21} strokeWidth={1.9} />
              </span>
              <span>{tab.label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          className="cp-tabbar__item"
          aria-expanded={drawerOpen}
          aria-controls="cp-nav"
          onClick={() => setNavOpen(true)}
        >
          <span className="cp-tabbar__icon" aria-hidden="true">
            <Menu size={21} strokeWidth={1.9} />
          </span>
          <span>القائمة</span>
        </button>
      </nav>
    </>
  )
}
