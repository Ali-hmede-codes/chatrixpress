import { MediaRow, OverlayCard } from './ArticleVisuals'
import { SectionChips } from './SectionChips'
import { SectionHeading } from './SectionHeading'
import type { HomepageSectionData } from './types'

/** Design 5: large video feature with three compact documentary rows. */
export function DocumentarySection({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  const [feature, ...rest] = section.articles
  const list = rest.slice(0, 3)
  const headingId = `${section.id}-heading`

  return (
    <section
      className="section-block section-design section-design-documentary"
      data-section-layout={section.layout}
      aria-labelledby={headingId}
    >
      <SectionHeading id={headingId} title={section.category.title} href={section.category.href} />
      <SectionChips chips={section.chips} />
      <div className={list.length > 0 ? 'layout-documentary-grid' : 'layout-documentary-grid layout-documentary-single'}>
        {feature ? (
          <OverlayCard
            article={feature}
            fallbackCategoryTitle={section.category.title}
            timeZone={timeZone}
            className="layout-documentary-feature"
            sizes="(max-width: 900px) 100vw, (max-width: 1200px) 58vw, 700px"
            preferredSize="large"
          />
        ) : null}
        {list.length > 0 ? (
          <div className="layout-documentary-list">
            {list.map((article) => (
              <MediaRow
                key={String(article.id)}
                article={article}
                fallbackCategoryTitle={section.category.title}
                timeZone={timeZone}
                className="layout-documentary-row"
                sizes="(max-width: 768px) 140px, 220px"
                preferredSize="small"
                showExcerpt
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
