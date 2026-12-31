import { SectionHeader } from '@/components/SectionHeader'
import { storiesPath } from '@/lib/urls'
import { STORIES_TITLE } from '../lib/story'
import type { StoryView } from '../lib/view'
import { StoryList } from './StoryList'

/** Homepage «القصص»: a row of circles that scrolls sideways (ADR-0039). */
export function StoriesSection({ stories }: { stories: StoryView[] }) {
  if (stories.length === 0) return null
  return (
    <section className="home-stories" aria-labelledby="home-stories-title">
      <SectionHeader
        id="home-stories-title"
        title={STORIES_TITLE}
        href={storiesPath()}
        moreLabel="عرض الكل"
      />
      <StoryList stories={stories} layout="rail" />
    </section>
  )
}
