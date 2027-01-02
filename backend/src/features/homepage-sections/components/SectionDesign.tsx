import type { ReactNode } from 'react'

import type { HomepageSectionLayoutKey } from '../layouts'
import { DocumentarySection } from './DocumentarySection'
import { FeatureListCardsSection } from './FeatureListCardsSection'
import { MixedMediaSection } from './MixedMediaSection'
import { PodcastCarouselSection } from './PodcastCarouselSection'
import { PressPanelsSection } from './PressPanelsSection'
import { SectionHeading } from './SectionHeading'
import { SectionViews } from './SectionViews'
import {
  CardSliderSection,
  LongReadsSection,
  NewsGridSection,
  NumberedListSection,
  OpinionSection,
  StoryCardsSection,
  StoryRowsSection,
  StorySliderSection,
} from './StoryDesigns'
import { VideoMosaicSection } from './VideoMosaicSection'
import type { HomepageSectionData } from './types'

type DesignKey = Exclude<HomepageSectionLayoutKey, 'cards'>

type DesignBody = (props: {
  section: HomepageSectionData
  timeZone?: string
}) => ReactNode

const DESIGNS: Record<DesignKey, { className: string; Body: DesignBody }> = {
  featureListCards: {
    className: 'section-design-feature-list',
    Body: FeatureListCardsSection,
  },
  mixedMedia: { className: 'section-design-mixed', Body: MixedMediaSection },
  pressPanels: { className: 'section-design-press', Body: PressPanelsSection },
  videoMosaic: { className: 'section-design-video', Body: VideoMosaicSection },
  documentary: { className: 'section-design-documentary', Body: DocumentarySection },
  podcastCarousel: { className: 'section-design-podcast', Body: PodcastCarouselSection },
  storyCards: { className: 'section-design-story', Body: StoryCardsSection },
  storySlider: { className: 'section-design-story', Body: StorySliderSection },
  cardSlider: { className: 'section-design-slider', Body: CardSliderSection },
  specialFile: { className: 'section-design-special', Body: StoryCardsSection },
  opinion: { className: 'section-design-opinion', Body: OpinionSection },
  storyRows: { className: 'section-band section-band-tint', Body: StoryRowsSection },
  longReads: { className: 'section-band section-band-dark', Body: LongReadsSection },
  videoStage: { className: 'section-band section-band-dark', Body: StorySliderSection },
  numberedList: { className: 'section-design-numbered', Body: NumberedListSection },
  newsGrid: { className: 'section-design-grid', Body: NewsGridSection },
}

/**
 * Shared frame (heading, subcategory chips) around every design except `cards`,
 * which the homepage renders itself.
 */
export function HomepageSectionDesign({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  if (section.layout === 'cards') return null
  const { className, Body } = DESIGNS[section.layout]
  const headingId = `${section.id}-heading`
  return (
    <section
      className={`section-block section-design ${className}`}
      data-section-layout={section.layout}
      aria-labelledby={headingId}
    >
      <SectionHeading id={headingId} title={section.title} href={section.category.href} />
      <SectionViews
        section={section}
        renderBody={(view) => <Body section={view} timeZone={timeZone} />}
      />
    </section>
  )
}
