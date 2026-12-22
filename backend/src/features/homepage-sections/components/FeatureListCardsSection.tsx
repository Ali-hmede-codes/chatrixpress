import { MediaCard, MediaRow, OverlayCard } from './ArticleVisuals'
import { SectionChips } from './SectionChips'
import { SectionHeading } from './SectionHeading'
import type { HomepageSectionData } from './types'

/** Design 1: one large feature, three side rows, four cards. */
export function FeatureListCardsSection({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  const [feature, ...rest] = section.articles
  const side = rest.slice(0, 3)
  const cards = rest.slice(3, 7)
  const headingId = `${section.id}-heading`

  return (
    <section
      className="section-block section-design section-design-feature-list"
      data-section-layout={section.layout}
      aria-labelledby={headingId}
    >
      <SectionHeading id={headingId} title={section.category.title} href={section.category.href} />
      <SectionChips chips={section.chips} />
      <div className="layout-feature-list">
        <div
          className={
            side.length > 0
              ? 'layout-feature-list-top'
              : 'layout-feature-list-top layout-feature-list-top-single'
          }
        >
          {feature ? (
            <OverlayCard
              article={feature}
              fallbackCategoryTitle={section.category.title}
              timeZone={timeZone}
              className="layout-feature-list-feature"
              sizes="(max-width: 900px) 100vw, (max-width: 1200px) 58vw, 660px"
              preferredSize="large"
            />
          ) : null}
          {side.length > 0 ? (
            <div className="layout-feature-list-side">
              {side.map((article) => (
                <MediaRow
                  key={String(article.id)}
                  article={article}
                  fallbackCategoryTitle={section.category.title}
                  timeZone={timeZone}
                  className="layout-feature-list-row"
                  sizes="(max-width: 768px) 120px, 180px"
                  preferredSize="small"
                />
              ))}
            </div>
          ) : null}
        </div>
        {cards.length > 0 ? (
          <div className="layout-feature-list-cards">
            {cards.map((article) => (
              <MediaCard
                key={String(article.id)}
                article={article}
                fallbackCategoryTitle={section.category.title}
                timeZone={timeZone}
                sizes="(max-width: 640px) 100vw, (max-width: 900px) 50vw, 300px"
                preferredSize="medium"
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
