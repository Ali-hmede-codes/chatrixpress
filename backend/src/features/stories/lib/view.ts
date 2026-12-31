import { resolveMediaForDisplay, type ResolvedMediaImage } from '../../../components/MediaImage'
import { parseUploadedVideo } from '../../../lib/video'
import { isSafeNavUrl } from '../../../lib/validation'

/** The shape of a story in the browser. */

export type StorySlide = {
  id: string
  caption: string
  url: string | null
  /** The picture, or the cover of the video. */
  image: ResolvedMediaImage | null
  /** Small copy of the picture, blurred behind it. */
  backdrop: string | null
  video: string | null
}

export type StoryView = {
  id: string
  /** Changes when a story is shown again, so readers see it as new. */
  seenKey: string
  title: string
  time: string
  author: { name: string; href: string | null; avatar: ResolvedMediaImage | null } | null
  square: ResolvedMediaImage | null
  cover: ResolvedMediaImage | null
  slides: StorySlide[]
}

type Row = Record<string, unknown>

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** Slides whose file was deleted from the library are left out. */
export function readStorySlides(rows: unknown): StorySlide[] {
  if (!Array.isArray(rows)) return []
  return (rows as Row[]).flatMap((row, index) => {
    // Not «large»: a picture under 1400px wide would fall back to the cropped «og» size.
    const image = resolveMediaForDisplay(row?.image, 'medium')
    const video = parseUploadedVideo(row?.video)?.sourceUrl ?? null
    if (!image && !video) return []
    const url = text(row.url)
    return [
      {
        id: String(row.id ?? index),
        caption: text(row.caption),
        url: url && isSafeNavUrl(url) ? url : null,
        image,
        backdrop: resolveMediaForDisplay(row.image, 'thumbnail')?.src ?? null,
        video,
      },
    ]
  })
}

/** Null when the story has nothing left to show. */
export function toStoryView(
  doc: Row,
  { time, author }: { time: string; author: StoryView['author'] },
): StoryView | null {
  const slides = readStorySlides(doc.slides)
  if (slides.length === 0) return null
  const pictures = [doc.cover, ...(doc.slides as Row[]).map((row) => row?.image)]
  const picture = pictures.find((media) => resolveMediaForDisplay(media) !== null)
  return {
    id: String(doc.id),
    seenKey: `${String(doc.id)}:${text(doc.publishedAt)}`,
    title: text(doc.title),
    time,
    author,
    square: resolveMediaForDisplay(picture, 'square', ''),
    cover: resolveMediaForDisplay(picture, 'medium', ''),
    slides,
  }
}
