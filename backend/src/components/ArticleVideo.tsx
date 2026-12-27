import type { ParsedVideo } from '@/lib/video'
import { resolveMediaForDisplay } from './MediaImage'
import { VideoPlayer } from './VideoPlayer'

/** Article-level video figure placed in the hero media slot. */
export function ArticleVideo({
  video,
  title,
  heading,
  posterMedia,
  priority = false,
}: {
  video: ParsedVideo
  title: string
  /** The video's own title, when the editor set one. */
  heading?: string | null
  posterMedia?: unknown
  priority?: boolean
}) {
  const poster = resolveMediaForDisplay(posterMedia, 'hero', title)
  const watchUrl = video.provider !== 'direct' ? video.watchUrl : null
  return (
    <figure className="article-video-figure">
      <VideoPlayer
        video={video}
        title={title}
        heading={heading}
        poster={poster}
        priority={priority}
      />
      {watchUrl ? (
        <figcaption>
          <a
            className="article-video-source"
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            مشاهدة على {video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}
          </a>
        </figcaption>
      ) : null}
    </figure>
  )
}
