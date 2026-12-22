import type { ParsedVideo } from '@/lib/video'
import { resolveMediaForDisplay } from './MediaImage'
import { VideoPlayer } from './VideoPlayer'

/** Article-level video figure placed in the hero media slot. */
export function ArticleVideo({
  video,
  title,
  caption,
  posterMedia,
  priority = false,
}: {
  video: ParsedVideo
  title: string
  caption?: string | null
  posterMedia?: unknown
  priority?: boolean
}) {
  const poster = resolveMediaForDisplay(posterMedia, 'hero', title)
  const watchUrl = video.provider !== 'direct' ? video.watchUrl : null
  return (
    <figure className="article-video-figure">
      <VideoPlayer video={video} title={title} poster={poster} priority={priority} />
      {caption || watchUrl ? (
        <figcaption dir="auto">
          <span>{caption || ''}</span>
          {watchUrl ? (
            <a
              className="article-video-source"
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              مشاهدة على {video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}
            </a>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  )
}
