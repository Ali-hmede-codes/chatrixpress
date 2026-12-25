import { resolveMediaForDisplay } from '@/components/MediaImage'
import { relationDoc } from '@/lib/public'
import { articlePath } from '@/lib/urls'
import { formatSectionWhen } from '../format'
import { PodcastCarousel, type PodcastSlide } from './PodcastCarousel'
import type { HomepageSectionData } from './types'

/** Design 6: podcast heading/chips plus a centred manual carousel. */
export function PodcastCarouselSection({
  section,
  timeZone,
}: {
  section: HomepageSectionData
  timeZone?: string
}) {
  const slides: PodcastSlide[] = section.articles
    .map((article) => {
      const title = typeof article.title === 'string' ? article.title.trim() : ''
      const href = title ? articlePath(article) : ''
      if (!title || !href) return null
      const cover = relationDoc(article.coverImage)
      const image = resolveMediaForDisplay(cover, 'large')
      const category = relationDoc(article.category)
      const source =
        (typeof category?.title === 'string' && category.title.trim()) ||
        section.category.title
      const when = formatSectionWhen(article.publishedAt, timeZone)
      return {
        id: String(article.id),
        title,
        href,
        meta: [source, when].filter(Boolean).join(' · '),
        image: image
          ? { src: image.src, width: image.width, height: image.height, alt: image.alt }
          : null,
      } satisfies PodcastSlide
    })
    .filter((slide): slide is PodcastSlide => slide !== null)

  return slides.length > 0 ? <PodcastCarousel slides={slides} /> : null
}
