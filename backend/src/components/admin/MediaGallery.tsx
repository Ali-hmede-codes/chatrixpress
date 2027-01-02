'use client'


import { Link } from '@payloadcms/ui'
import { ListShell, useAdminList } from './ListShell'

type MediaSize = {
  height?: number | null
  url?: string | null
  width?: number | null
}

type MediaListItem = {
  alt?: string | null
  filename?: string | null
  height?: number | null
  id: number | string
  sizes?: Record<string, MediaSize | undefined> | null
  url?: string | null
  width?: number | null
}

function thumbnailOf(doc: MediaListItem): string | undefined {
  return doc.sizes?.thumbnail?.url || doc.sizes?.square?.url || doc.url || undefined
}

/**
 * Picture grid for the Media tab. Search, filters, pagination and uploads come
 * from Payload's list view; the relation-picker drawer keeps Payload's table.
 */
export function MediaGallery() {
  const { docs, total, adminRoute } = useAdminList<MediaListItem>()
  if (docs.length === 0) return null

  return (
    <ListShell summary={`الصور: ${total}`} layout="media">
      {docs.map((doc) => {
        const source = thumbnailOf(doc)
        const label = doc.alt?.trim() || doc.filename || 'صورة'
        const dimensions = doc.width && doc.height ? `${doc.width}×${doc.height}` : null
        return (
          <Link
            key={doc.id}
            aria-label={`تعديل الصورة: ${label}`}
            className="cp-tile"
            href={`${adminRoute}/collections/media/${encodeURIComponent(String(doc.id))}`}
            prefetch={false}
          >
            <span className="cp-tile__media">
              {source ? (
                <img alt="" decoding="async" loading="lazy" src={source} />
              ) : (
                <span className="cp-tile__placeholder">لا توجد صورة</span>
              )}
            </span>
            <span className="cp-tile__body">
              <strong title={label}>{label}</strong>
              <span className="cp-tile__meta" dir="ltr">
                {[doc.filename, dimensions].filter(Boolean).join(' · ')}
              </span>
            </span>
          </Link>
        )
      })}
    </ListShell>
  )
}
