import type { ParsedVideo } from '@/lib/video'
import { VideoPlayer } from './VideoPlayer'

/** Inline video block inside the article/page rich text. */
export function InlineVideo({
  video,
  title,
  caption,
}: {
  video: ParsedVideo
  title?: string | null
  caption?: string | null
}) {
  return (
    <figure className="article-inline-video">
      <VideoPlayer video={video} title={title || 'مقطع فيديو'} heading={title} poster={null} />
      {caption ? <figcaption dir="auto">{caption}</figcaption> : null}
    </figure>
  )
}
