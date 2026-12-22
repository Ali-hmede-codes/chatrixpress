import { DocumentarySection } from './DocumentarySection'
import { FeatureListCardsSection } from './FeatureListCardsSection'
import { MixedMediaSection } from './MixedMediaSection'
import { PodcastCarouselSection } from './PodcastCarouselSection'
import { PressPanelsSection } from './PressPanelsSection'
import { VideoMosaicSection } from './VideoMosaicSection'
import type { HomepageSectionData } from './types'

/** Selects one of the six owner reference designs; `cards` is rendered by the homepage itself. */
export function HomepageSectionDesign({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  switch (section.layout) {
    case 'featureListCards':
      return <FeatureListCardsSection section={section} timeZone={timeZone} />
    case 'mixedMedia':
      return <MixedMediaSection section={section} timeZone={timeZone} />
    case 'pressPanels':
      return <PressPanelsSection section={section} timeZone={timeZone} />
    case 'videoMosaic':
      return <VideoMosaicSection section={section} timeZone={timeZone} />
    case 'documentary':
      return <DocumentarySection section={section} timeZone={timeZone} />
    case 'podcastCarousel':
      return <PodcastCarouselSection section={section} timeZone={timeZone} />
    default:
      return null
  }
}
