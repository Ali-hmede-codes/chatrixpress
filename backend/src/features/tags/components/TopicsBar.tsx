import Link from 'next/link'

import { TrendIcon } from '@/components/icons'
import { tagPath } from '@/lib/urls'
import type { Topic } from '../lib/topics'

/** Topics of the latest news in one line that stays in view while reading. */
export function TopicsBar({ topics }: { topics: Topic[] }) {
  if (topics.length < 3) return null
  return (
    <nav className="topics-bar" aria-label="مواضيع الآن">
      <TrendIcon className="topics-bar-icon" />
      <ul>
        {topics.map((topic) => (
          <li key={topic.slug}>
            <Link href={tagPath(topic.slug)} dir="auto">
              {topic.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
