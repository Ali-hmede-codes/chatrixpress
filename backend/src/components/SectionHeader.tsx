import type { ReactNode } from 'react'
import Link from 'next/link'

import { ArrowLeftIcon } from './icons'

/** Shared editorial section heading with optional linked title and "more" link. */
export function SectionHeader({
  title,
  titleHref,
  href,
  moreLabel = 'المزيد',
  id,
  subtitle,
  icon,
}: {
  title: string
  titleHref?: string
  href?: string
  moreLabel?: string
  id?: string
  subtitle?: string
  /** Decorative icon shown before the title. */
  icon?: ReactNode
}) {
  return (
    <div className="section-heading-row">
      <div className="section-heading-wrap">
        <h2 id={id} className="section-heading">
          {icon ? (
            <span className="section-heading-icon" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          {titleHref ? (
            <Link href={titleHref} className="section-heading-link">
              <span dir="auto">{title}</span>
            </Link>
          ) : (
            <span dir="auto">{title}</span>
          )}
        </h2>
        {subtitle ? <span className="section-subtitle">{subtitle}</span> : null}
      </div>
      {href ? (
        <Link href={href} className="section-more" aria-label={`${moreLabel} من ${title}`}>
          <span>{moreLabel}</span>
          <ArrowLeftIcon className="section-more-icon" />
        </Link>
      ) : null}
    </div>
  )
}
