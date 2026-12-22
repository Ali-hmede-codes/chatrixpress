import Link from 'next/link'

import { ArrowLeftIcon } from '@/components/icons'

/** Reference-style section heading: title, hairline, and a round arrow link. */
export function SectionHeading({
  id,
  title,
  href,
}: {
  id: string
  title: string
  href: string
}) {
  return (
    <div className="section-media-heading">
      <h2 id={id} className="section-media-heading-title">
        <Link href={href} className="section-media-heading-link">
          <span dir="auto">{title}</span>
        </Link>
      </h2>
      <span className="section-media-heading-rule" aria-hidden="true" />
      <Link
        href={href}
        className="section-media-heading-arrow"
        aria-label={`عرض المزيد من ${title}`}
      >
        <ArrowLeftIcon className="section-media-heading-icon" />
      </Link>
    </div>
  )
}
