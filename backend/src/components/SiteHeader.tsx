import type { ReactNode } from 'react'
import Link from 'next/link'

import type { CategoryNode } from '@/lib/categories'
import { formatLongDate } from '@/lib/format'
import {
  buildHeaderNavigation,
} from '@/lib/header-nav'
import {
  headerLogoAspectRatio,
  headerShowsSiteName,
  normalizeHeaderLogoAspect,
} from '@/lib/header-logo'
import { MediaImage } from './MediaImage'
import { MobileMenu, type NavItem } from './MobileMenu'
import { CaretDownIcon, SearchIcon } from './icons'
import { SocialLinks } from './SocialLinks'
import type { FeatureFlags } from '@/lib/flags'
import { relationDoc } from '@/lib/public'

type AnyDoc = Record<string, any>

function isExternalUrl(url: string | undefined): boolean {
  if (!url) return false
  return /^https?:\/\//i.test(url) || url.startsWith('//')
}

/** Drop nav links whose optional public route is disabled by feature flags. */
function filterNavItems(raw: unknown, flags: FeatureFlags): NavItem[] {
  if (!Array.isArray(raw)) return []
  const items: NavItem[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const label = typeof entry.label === 'string' ? entry.label.trim() : ''
    const url = typeof entry.url === 'string' ? entry.url.trim() : ''
    if (!label || !url) continue
    if (isExternalUrl(url) && !/^https:\/\//i.test(url)) continue
    if (url === '/search' && !flags.search) continue
    if ((url === '/stories' || url.startsWith('/stories/')) && !flags.stories) continue
    if (url.startsWith('/tag/') && !(flags.tags && flags.tagPages)) continue
    if ((url === '/trending' || url.startsWith('/trending/')) && !(flags.trending && flags.trendingPage)) {
      continue
    }
    items.push({ label, url, newTab: entry.newTab === true })
  }
  return items
}

function NavAnchor({
  item,
  className,
  trailing,
}: {
  item: NavItem
  className?: string
  trailing?: ReactNode
}) {
  const content = (
    <>
      <span dir="auto">{item.label}</span>
      {trailing}
    </>
  )
  if (!item.url) return <span className={className}>{content}</span>
  if (isExternalUrl(item.url)) {
    return (
      <a
        href={item.url}
        className={className}
        {...(item.newTab || true ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {content}
      </a>
    )
  }
  return (
    <Link
      href={item.url}
      className={className}
      {...(item.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {content}
    </Link>
  )
}

function DropdownLinks({ items }: { items: NavItem[] }) {
  return (
    <ul className="site-nav__dropdown-list">
      {items.map((item, index) => (
        <li key={`${item.url ?? 'group'}-${item.label}-${index}`}>
          <NavAnchor item={{ ...item, children: undefined }} className="site-nav__dropdown-link" />
          {item.children?.length ? <DropdownLinks items={item.children} /> : null}
        </li>
      ))}
    </ul>
  )
}

function DesktopNavItem({ item, index }: { item: NavItem; index: number }) {
  const hasChildren = Boolean(item.children?.length)
  const key = `${item.url ?? 'group'}-${item.label}-${index}`
  if (!hasChildren) {
    return (
      <div className="site-nav__item" key={key}>
        <NavAnchor item={item} className="site-nav__link" />
      </div>
    )
  }
  if (item.url) {
    return (
      <div className="site-nav__item site-nav__item--dropdown" key={key}>
        <NavAnchor
          item={item}
          className="site-nav__link"
          trailing={<CaretDownIcon className="site-nav__chevron" />}
        />
        <div className="site-nav__dropdown">
          <div className="site-nav__dropdown-inner">
            <DropdownLinks items={item.children ? item.children : []} />
          </div>
        </div>
      </div>
    )
  }
  return (
    <details className="site-nav__more" key={key}>
      <summary className="site-nav__link site-nav__more-toggle">
        <span dir="auto">{item.label}</span>
        <CaretDownIcon className="site-nav__chevron" />
      </summary>
      <div className="site-nav__more-panel">
        <div className="site-nav__more-inner">
          <p className="site-nav__more-heading">تصنيفات أخرى</p>
          <div className="site-nav__more-grid">
            {(item.children ?? []).map((child, childIndex) => (
              <div
                className="site-nav__more-group"
                key={`${child.url ?? 'group'}-${child.label}-${childIndex}`}
              >
                <NavAnchor
                  item={{ ...child, children: undefined }}
                  className="site-nav__more-title"
                />
                {child.children?.length ? <DropdownLinks items={child.children} /> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </details>
  )
}

export function SiteHeader({
  siteName,
  siteDescription,
  header,
  footer,
  flags,
  categories,
}: {
  siteName: string
  siteDescription?: string
  header: AnyDoc | null
  footer?: AnyDoc | null
  flags: FeatureFlags
  categories: CategoryNode[]
}) {
  const logo = relationDoc(header?.logo)
  const logoAspect = normalizeHeaderLogoAspect(header?.logoAspectRatio)
  const showSiteName = headerShowsSiteName(header?.showSiteName, Boolean(logo))
  const manualItems = filterNavItems(header?.navItems, flags)
  const showCategories = header?.showCategories !== false
  const items: NavItem[] = buildHeaderNavigation({
    categories,
    manualItems,
    showCategories,
    categoriesPosition: header?.categoriesPosition,
  })
  const showSearch = Boolean(flags.search) && header?.showSearch !== false
  const now = new Date()
  const description = (siteDescription ?? '').trim()

  return (
    <header className="site-header">
      <div className="site-topbar">
        <div className="site-container site-topbar-inner">
          <div className="site-topbar-start">
            <time className="site-topbar-date" dateTime={now.toISOString()}>
              {formatLongDate(now)}
            </time>
            {description ? (
              <span className="site-topbar-note" dir="auto">
                {description}
              </span>
            ) : null}
          </div>
          <SocialLinks links={footer?.socialLinks} variant="header" />
        </div>
      </div>

      <div className="site-container site-header-inner">
        <Link href="/" className="site-brand" aria-label={`${siteName} - الصفحة الرئيسية`}>
          {logo ? (
            <span
              className="site-brand-logo"
              style={{ aspectRatio: headerLogoAspectRatio(logoAspect, logo) }}
              data-logo-ratio={logoAspect}
            >
              <MediaImage
                media={logo}
                preferredSize="thumbnail"
                sizes="176px"
                alt={typeof logo.alt === 'string' && logo.alt.trim() ? logo.alt : siteName}
                fit="contain"
              />
            </span>
          ) : (
            <span className="site-brand-mark" aria-hidden="true" />
          )}
          {showSiteName ? (
            <span className="site-brand-name" dir="auto">
              {siteName}
            </span>
          ) : null}
        </Link>

        <nav className="site-nav" aria-label="التنقل الرئيسي">
          {items.map((item, index) => (
            <DesktopNavItem key={`${item.url ?? 'group'}-${item.label}-${index}`} item={item} index={index} />
          ))}
        </nav>

        <div className="site-header-actions">
          {showSearch ? (
            <Link href="/search" className="header-action" aria-label="البحث في الموقع">
              <SearchIcon />
              <span className="header-search-label">بحث</span>
            </Link>
          ) : null}
          <MobileMenu items={items} searchHref={showSearch ? '/search' : null} />
        </div>
      </div>
    </header>
  )
}
