'use client'

import { Link } from '@payloadcms/ui'
import { Play } from 'lucide-react'

import { ListShell, useAdminList } from './ListShell'

type VideoItem = {
  filename?: string | null
  filesize?: number | null
  id: number | string
  mimeType?: string | null
  title?: string | null
}

function formatSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null
  if (bytes >= 1024 * 1024) {
    const value = bytes / (1024 * 1024)
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} MB`
  }
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

function formatLabel(doc: VideoItem): string {
  const extension = doc.filename?.split('.').pop()
  if (extension) return extension.toUpperCase()
  const subtype = doc.mimeType?.split('/').pop()
  return subtype ? subtype.toUpperCase() : 'فيديو'
}

/** Tile view for the Videos tab; pickers keep Payload's selectable table. */
export function VideoGallery() {
  const { docs, total, adminRoute } = useAdminList<VideoItem>()
  if (docs.length === 0) return null

  return (
    <ListShell summary={`الفيديوهات: ${total}`} layout="media">
      {docs.map((doc) => {
        const title = doc.title?.trim() || doc.filename || 'فيديو'
        return (
          <Link
            key={doc.id}
            aria-label={`تعديل الفيديو: ${title}`}
            className="cp-tile"
            href={`${adminRoute}/collections/videos/${encodeURIComponent(String(doc.id))}`}
            prefetch={false}
          >
            <span className="cp-tile__media cp-tile__media--video">
              <span className="cp-tile__play" aria-hidden="true">
                <Play fill="currentColor" size={20} strokeWidth={1.5} />
              </span>
              <span className="cp-tile__format">{formatLabel(doc)}</span>
            </span>
            <span className="cp-tile__body">
              <strong title={title}>{title}</strong>
              <span className="cp-tile__meta" dir="ltr">
                {[doc.filename, formatSize(doc.filesize)].filter(Boolean).join(' · ')}
              </span>
            </span>
          </Link>
        )
      })}
    </ListShell>
  )
}
