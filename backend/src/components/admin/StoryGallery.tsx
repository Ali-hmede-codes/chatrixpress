'use client'

import { Link } from '@payloadcms/ui'
import { Play } from 'lucide-react'

import { ListShell, useAdminList } from './ListShell'
import { useMediaThumbnails } from './useMediaThumbnails'

type StoryItem = {
  id: number | string
  title?: string | null
  published?: boolean | null
  homeDuration?: string | null
  homeUntil?: string | null
  cover?: unknown
  slides?: Array<{ image?: unknown }> | null
}

const idOf = (value: unknown): string | null => {
  const id = value && typeof value === 'object' ? (value as { id?: unknown }).id : value
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}

const pictureOf = (doc: StoryItem) =>
  idOf(doc.cover) ?? doc.slides?.map((slide) => idOf(slide.image)).find(Boolean) ?? null

function statusOf(doc: StoryItem): string {
  if (!doc.published) return 'مخفية'
  if (doc.homeDuration === 'always' || Date.parse(doc.homeUntil ?? '') > Date.now()) {
    return 'في الصفحة الرئيسية'
  }
  return 'في صفحة القصص فقط'
}

/** Tile view for the Stories tab: picture, title, and where the story shows now. */
export function StoryGallery() {
  const { docs, total, adminRoute, apiRoute } = useAdminList<StoryItem>()
  const pictures = useMediaThumbnails(docs.map(pictureOf), apiRoute)
  if (docs.length === 0) return null

  return (
    <ListShell summary={`القصص: ${total}`} layout="media">
      {docs.map((doc) => {
        const title = doc.title?.trim() || 'قصة بلا عنوان'
        const source = pictures[pictureOf(doc) ?? '']
        return (
          <Link
            key={doc.id}
            aria-label={`تعديل القصة: ${title}`}
            className="cp-tile"
            href={`${adminRoute}/collections/stories/${encodeURIComponent(String(doc.id))}`}
            prefetch={false}
          >
            <span className="cp-tile__media cp-tile__media--story">
              {source ? (
                <img alt="" decoding="async" loading="lazy" src={source} />
              ) : (
                <span className="cp-tile__play" aria-hidden="true">
                  <Play fill="currentColor" size={20} strokeWidth={1.5} />
                </span>
              )}
            </span>
            <span className="cp-tile__body">
              <strong title={title}>{title}</strong>
              <span className="cp-tile__meta">
                {statusOf(doc)} · الشرائح: {doc.slides?.length ?? 0}
              </span>
            </span>
          </Link>
        )
      })}
    </ListShell>
  )
}
