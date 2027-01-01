import { relationDoc, type AnyDoc } from '@/lib/public'
import { parseUploadedVideo, parseVideoUrl } from '@/lib/video'
import { ArticleVideo } from './ArticleVideo'
import { MediaImage } from './MediaImage'

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** The article's video, or its cover picture with caption and credit. */
export function ArticleHero({
  article,
  title,
  sizes,
}: {
  article: AnyDoc
  title: string
  sizes: string
}) {
  const cover = relationDoc(article.coverImage)
  const videoDoc = relationDoc(article.videoFile)
  const video = parseUploadedVideo(videoDoc) ?? parseVideoUrl(article.videoUrl)
  if (video) {
    const videoTitle = text(article.videoTitle) || text(videoDoc?.title)
    return (
      <ArticleVideo
        video={video}
        title={videoTitle || title}
        heading={videoTitle || null}
        posterMedia={cover}
        priority
      />
    )
  }
  if (!cover) return null

  const caption = text(article.coverCaption) || text(cover.caption)
  const credit = text(cover.credit)
  return (
    <figure className="article-hero-figure">
      <div className="article-hero-media">
        <MediaImage
          media={cover}
          preferredSize="hero"
          sizes={sizes}
          priority
          alt={text(cover.alt) ? (cover.alt as string) : title}
          cover
        />
      </div>
      {caption || credit ? (
        <figcaption dir="auto">
          {caption}
          {credit ? <span className="block text-xs mt-1">مصدر الصورة: {credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  )
}
