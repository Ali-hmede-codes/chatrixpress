import { MediaCard, MediaRow } from './ArticleVisuals'
import { SectionChips } from './SectionChips'
import { SectionHeading } from './SectionHeading'
import type { HomepageSectionData } from './types'

/** Design 3: 3x2 press grid plus two optional side category panels. */
export function PressPanelsSection({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  const items = section.articles.slice(0, 6)
  const headingId = `${section.id}-heading`

  return (
    <section
      className="section-block section-design section-design-press"
      data-section-layout={section.layout}
      aria-labelledby={headingId}
    >
      <SectionHeading id={headingId} title={section.category.title} href={section.category.href} />
      <SectionChips chips={section.chips} />
      <div className="layout-press">
        <div className="layout-press-grid">
          {items.map((article) => (
            <MediaRow
              key={String(article.id)}
              article={article}
              fallbackCategoryTitle={section.category.title}
              timeZone={timeZone}
              className="layout-press-item"
              sizes="(max-width: 768px) 120px, 180px"
              preferredSize="small"
            />
          ))}
        </div>
        {section.sidePanels.length > 0 ? (
          <div className="layout-press-sides">
            {section.sidePanels.map((panel) => {
              const panelHeadingId = `${section.id}-side-${String(panel.category.id)}-heading`
              return (
                <div className="layout-press-panel" key={String(panel.category.id)}>
                  <SectionHeading
                    id={panelHeadingId}
                    title={panel.category.title}
                    href={panel.category.href}
                  />
                  <div className="layout-press-panel-cards">
                    {panel.articles.slice(0, 2).map((article) => (
                      <MediaCard
                        key={String(article.id)}
                        article={article}
                        fallbackCategoryTitle={panel.category.title}
                        timeZone={timeZone}
                        sizes="(max-width: 640px) 100vw, 280px"
                        preferredSize="medium"
                        showMeta={false}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
      </div>
    </section>
  )
}
