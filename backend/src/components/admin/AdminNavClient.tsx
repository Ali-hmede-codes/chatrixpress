'use client'

import { LogOut, Plus, UserRound, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { NavWrapper } from '@payloadcms/next/client'
import { useNav } from '@payloadcms/ui'

export type AdminNavRole = 'admin' | 'author'

export type AdminNavLink = {
  href: string
  label: string
  /** Used by the existing admin icon stylesheet. */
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
  groups: AdminNavGroup[]
}

function isActivePath(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin' || pathname === '/admin/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AdminNavClient({
  brandName,
  panelLabel,
  siteHref,
  role,
  userName,
  groups,
}: AdminNavClientProps) {
  const pathname = usePathname() || '/admin'
  const { setNavOpen } = useNav()
  const homeHref = role === 'admin' ? '/admin' : '/admin/collections/articles'
  const roleLabel = role === 'admin' ? 'مدير التحرير' : 'محرر'

  const closeOnMobile = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches) {
      setNavOpen(false)
    }
  }

  return (
    <NavWrapper baseClass="nav">
      <div className="cp-nav">
        <div className="cp-nav__brand-row">
          <Link href={homeHref} className="cp-nav__brand" prefetch={false} onClick={closeOnMobile}>
            <span className="cp-nav__mark" aria-hidden="true" />
            <span className="cp-nav__brand-copy">
              <strong dir="auto">{brandName}</strong>
              <small>{panelLabel}</small>
            </span>
          </Link>
          <button
            type="button"
            className="cp-nav__close"
            aria-label="إغلاق القائمة"
            onClick={() => setNavOpen(false)}
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <Link
          href="/admin/collections/articles/create"
          className="cp-nav__new"
          prefetch={false}
          onClick={closeOnMobile}
        >
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>مقال جديد</span>
        </Link>

        <nav className="cp-nav__nav" aria-label="أقسام لوحة التحكم">
          {groups.map((group, groupIndex) => (
            <div className="cp-nav__group" key={`${group.label || 'main'}-${groupIndex}`}>
              {group.label ? <p className="cp-nav__group-label">{group.label}</p> : null}
              <div className="cp-nav__links">
                {group.links.map((link) => {
                  const active = isActivePath(pathname, link.href)
                  return (
                    <Link
                      key={link.href}
                      id={link.iconId}
                      href={link.href}
                      prefetch={false}
                      onClick={closeOnMobile}
                      aria-current={active ? 'page' : undefined}
                      className={`nav__link cp-nav__link${active ? ' active' : ''}`}
                    >
                      <span className="cp-nav__link-label">{link.label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="cp-nav__footer">
          <Link
            href={siteHref}
            className="cp-nav__site-link"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span aria-hidden="true">↗</span>
            <span>معاينة الموقع</span>
          </Link>
          <div className="cp-nav__user">
            <span className="cp-nav__user-icon" aria-hidden="true">
              <UserRound size={17} strokeWidth={1.9} />
            </span>
            <span className="cp-nav__user-copy">
              <strong dir="auto">{userName || 'حساب التحرير'}</strong>
              <small>{roleLabel}</small>
            </span>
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
      </div>
    </NavWrapper>
  )
}
