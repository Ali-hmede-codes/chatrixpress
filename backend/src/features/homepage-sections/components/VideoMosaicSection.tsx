import { OverlayCard } from './ArticleVisuals'
import type { HomepageSectionData } from './types'

/** Design 4: large video feature plus a 2x2 grid of smaller video tiles. */
export function VideoMosaicSection({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  const [feature, ...rest] = section.articles
  const tiles = rest.slice(0, 4)

  return (
    <div
      className={
        tiles.length > 0
          ? 'layout-video-mosaic-grid'
          : 'layout-video-mosaic-grid layout-video-mosaic-single'
      }
    >
      {feature ? (
        <OverlayCard
          article={feature}
          fallbackCategoryTitle={section.category.title}
          timeZone={timeZone}
          className="layout-video-mosaic-feature"
          sizes="(max-width: 900px) 100vw, (max-width: 1200px) 58vw, 680px"
          preferredSize="large"
        />
      ) : null}
      {tiles.length > 0 ? (
        <div className="layout-video-mosaic-small">
          {tiles.map((article) => (
            <OverlayCard
              key={String(article.id)}
              article={article}
              fallbackCategoryTitle={section.category.title}
              timeZone={timeZone}
              className="layout-video-mosaic-tile"
              sizes="(max-width: 640px) 50vw, 260px"
              preferredSize="medium"
              showMeta={false}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
