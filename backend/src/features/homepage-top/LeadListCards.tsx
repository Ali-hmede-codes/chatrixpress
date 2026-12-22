import {
  MediaCard,
  MediaRow,
  OverlayCard,
} from '@/features/homepage-sections/components/ArticleVisuals'
import type { AnyDoc } from '@/lib/public'

/**
 * Homepage top design: the main story as the big feature, three "other news"
 * rows on the left, and four cards below. It intentionally has no visible
 * section heading so it can replace the old hero + أخبار أخرى block directly.
 */
export function HomepageTopLeadList({
  articles,
  timeZone,
}: {
  articles: AnyDoc[]
  timeZone?: string
}) {
  const [feature, ...rest] = articles
  if (!feature) return null
  const side = rest.slice(0, 3)
  const cards = rest.slice(3, 7)

  return (
    <section
      className="home-top-reference"
      aria-label="أبرز الأخبار"
      data-home-top-layout="leadListCards"
    >
      <div className="layout-feature-list">
        <div
          className={
            side.length > 0
              ? 'layout-feature-list-top'
              : 'layout-feature-list-top layout-feature-list-top-single'
          }
        >
          <OverlayCard
            article={feature}
            fallbackCategoryTitle="أخبار"
            timeZone={timeZone}
            className="layout-feature-list-feature"
            sizes="(max-width: 900px) 100vw, (max-width: 1200px) 58vw, 660px"
            preferredSize="large"
            priority
            headingLevel="h2"
          />
          {side.length > 0 ? (
            <div className="layout-feature-list-side">
              {side.map((article) => (
                <MediaRow
                  key={String(article.id)}
                  article={article}
                  fallbackCategoryTitle="أخبار"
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
                fallbackCategoryTitle="أخبار"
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
