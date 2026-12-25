import Link from 'next/link'
import type { ReactNode } from 'react'

import { ArrowLeftIcon } from '@/components/icons'
import { SectionChips } from './SectionChips'
import type { HomepageSectionData } from './types'

/**
 * Renders a section body once for the whole category and once per subcategory,
 * using the same design, and lets the chips switch between them.
 */
export function SectionViews({
  section,
  renderBody,
}: {
  section: HomepageSectionData
  renderBody: (section: HomepageSectionData) => ReactNode
}) {
  const views = section.subcategories.map(({ category, articles }) => ({
    categoryId: String(category.id),
    content:
      articles.length > 0 ? (
        <>
          {renderBody({
            ...section,
            id: `${section.id}-${String(category.id)}`,
            category,
            articles,
            // The selected subcategory already fills the main area.
            sidePanels: section.sidePanels.filter(
              (panel) => String(panel.category.id) !== String(category.id),
            ),
          })}
          <p className="section-view-more">
            <Link href={category.href} className="section-more">
              <span dir="auto">{`كل مقالات ${category.title}`}</span>
              <ArrowLeftIcon className="section-more-icon" />
            </Link>
          </p>
        </>
      ) : (
        <p className="section-view-empty" dir="auto">
          {`لا توجد مقالات منشورة في «${category.title}» بعد.`}
        </p>
      ),
  }))

  return (
    <SectionChips chips={section.chips} views={views}>
      {renderBody(section)}
    </SectionChips>
  )
}
