import { articleHasVideo } from '@/lib/video'
import { PlayIcon } from './icons'

/** Small "فيديو" marker for cards, hero modules and lists. */
export function VideoBadge({
  videoUrl,
  videoFile,
  content,
}: {
  videoUrl?: unknown
  videoFile?: unknown
  content?: unknown
}) {
  if (!articleHasVideo({ videoUrl, videoFile, content })) return null
  return (
    <span className="video-badge">
      <PlayIcon />
      فيديو
    </span>
  )
}
