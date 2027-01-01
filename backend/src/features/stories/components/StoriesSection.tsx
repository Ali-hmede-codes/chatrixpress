import { storiesPath } from '@/lib/urls'
import { STORIES_TITLE } from '../lib/story'
import type { StoryView } from '../lib/view'
import { StoryList } from './StoryList'

/**
 * Homepage «القصص»: a row of circles that scrolls sideways (ADR-0039). It has no
 * visible heading; its last circle opens the page with all stories.
 */
export function StoriesSection({ stories }: { stories: StoryView[] }) {
  if (stories.length === 0) return null
  return (
    <section className="home-stories" aria-label={STORIES_TITLE}>
      <StoryList stories={stories} layout="rail" moreHref={storiesPath()} />
    </section>
  )
}
