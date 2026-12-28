import Image from 'next/image'

import type { QuickNewsItem } from '@/features/quick-news/lib'
import { ImageIcon, PlayIcon } from './icons'
import { resolveMediaForDisplay } from './MediaImage'
import type { QuickNewsMediaView } from './QuickNewsMediaButton'

/** Only what the browser needs to show the image or video; null for text. */
export function quickNewsMediaView(item: QuickNewsItem): QuickNewsMediaView | null {
  const base = { title: item.title, breaking: item.breaking }
  if (item.media?.type === 'video') {
    return { ...base, content: { type: 'video', video: item.media.video } }
  }
  const image = resolveMediaForDisplay(item.media?.image, 'large')
  return image ? { ...base, content: { type: 'image', image } } : null
}

export function quickNewsMediaLabel(view: QuickNewsMediaView): string {
  return view.content.type === 'video' ? 'مشاهدة الفيديو' : 'عرض الصورة'
}

/** Small picture beside a headline; videos show a play sign. */
export function QuickNewsThumb({ item }: { item: QuickNewsItem }) {
  const image =
    item.media?.type === 'image' ? resolveMediaForDisplay(item.media.image, 'thumbnail') : null
  return image ? (
    <Image src={image.src} alt="" width={image.width} height={image.height} sizes="96px" />
  ) : (
    <PlayIcon />
  )
}

export function QuickNewsMediaIcon({ view }: { view: QuickNewsMediaView }) {
  return view.content.type === 'video' ? <PlayIcon /> : <ImageIcon />
}
