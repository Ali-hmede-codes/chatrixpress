import type { ReactNode } from 'react'

import type { HomepageSectionLayoutKey } from '../layouts'
import { DocumentarySection } from './DocumentarySection'
import { FeatureListCardsSection } from './FeatureListCardsSection'
import { MixedMediaSection } from './MixedMediaSection'
import { PodcastCarouselSection } from './PodcastCarouselSection'
import { PressPanelsSection } from './PressPanelsSection'
import { SectionHeading } from './SectionHeading'
import { SectionViews } from './SectionViews'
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
}

/**
 * Shared frame (heading, subcategory chips) around one of the six owner
 * reference designs; `cards` is rendered by the homepage itself.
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
      <SectionHeading id={headingId} title={section.category.title} href={section.category.href} />
      <SectionViews
        section={section}
        renderBody={(view) => <Body section={view} timeZone={timeZone} />}
      />
    </section>
  )
}
