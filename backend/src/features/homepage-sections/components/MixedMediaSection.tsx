import { MediaCard, MediaRow, OverlayCard } from './ArticleVisuals'
import { SectionChips } from './SectionChips'
import { SectionHeading } from './SectionHeading'
import type { HomepageSectionData } from './types'

/** Design 2: two large features, four compact rows, two video cards. */
export function MixedMediaSection({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  const [wideFeature, sideFeature, ...rest] = section.articles
  const list = rest.slice(0, 4)
  const videos = rest.slice(4, 6)
  const headingId = `${section.id}-heading`

  return (
    <section
      className="section-block section-design section-design-mixed"
      data-section-layout={section.layout}
      aria-labelledby={headingId}
    >
      <SectionHeading id={headingId} title={section.category.title} href={section.category.href} />
      <SectionChips chips={section.chips} />
      <div className="layout-mixed">
        {(wideFeature || sideFeature) && (
          <div
            className={
              wideFeature && sideFeature
                ? 'layout-mixed-top'
                : 'layout-mixed-top layout-mixed-top-single'
            }
          >
            {wideFeature ? (
              <OverlayCard
                article={wideFeature}
                fallbackCategoryTitle={section.category.title}
                timeZone={timeZone}
                className="layout-mixed-wide"
                sizes="(max-width: 900px) 100vw, (max-width: 1200px) 58vw, 720px"
                preferredSize="large"
              />
            ) : null}
            {sideFeature ? (
              <OverlayCard
                article={sideFeature}
                fallbackCategoryTitle={section.category.title}
                timeZone={timeZone}
                className="layout-mixed-side"
                sizes="(max-width: 900px) 100vw, 420px"
                preferredSize="large"
              />
            ) : null}
          </div>
        )}
        {(videos.length > 0 || list.length > 0) && (
          <div
            className={
              videos.length > 0 && list.length > 0
                ? 'layout-mixed-bottom'
                : 'layout-mixed-bottom layout-mixed-bottom-single'
            }
          >
            {videos.length > 0 ? (
              <div className="layout-mixed-videos">
                {videos.map((article) => (
                  <MediaCard
                    key={String(article.id)}
                    article={article}
                    fallbackCategoryTitle={section.category.title}
                    timeZone={timeZone}
                    sizes="(max-width: 640px) 100vw, 320px"
                    preferredSize="medium"
                  />
                ))}
              </div>
            ) : null}
            {list.length > 0 ? (
              <div className="layout-mixed-list">
                {list.map((article) => (
                  <MediaRow
                    key={String(article.id)}
                    article={article}
                    fallbackCategoryTitle={section.category.title}
                    timeZone={timeZone}
                    className="layout-mixed-row"
                    sizes="120px"
                    preferredSize="thumbnail"
                    showMeta={false}
                  />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}
