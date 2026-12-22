'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import Link from 'next/link'
import { useState } from 'react'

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

function labelOf(doc: MediaListItem): string {
  return doc.alt?.trim() || doc.filename || 'صورة'
}

/**
 * Card grid for the admin Media tab. The search/filter/pagination controls and
 * all upload actions still come from Payload's list view; this component only
 * replaces the dense table with visual cards. The relation-picker drawer keeps
 * Payload's table (see admin-theme.css) so choosing an existing image still
 * works inside the article editor.
 */
export function MediaGallery() {
  const { data } = useListQuery()
  const { config } = useConfig()
  const [view, setView] = useState<'grid' | 'table'>('grid')
  const docs = (data?.docs ?? []) as unknown as MediaListItem[]

  if (docs.length === 0) return null

  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const total = data?.totalDocs ?? docs.length
  const page = data?.page ?? 1
  const totalPages = data?.totalPages ?? 1

  return (
    <section className="cp-media-gallery" data-view={view} aria-label="معرض الصور">
      <div className="cp-media-gallery__header">
        <div>
          <strong>{total} صورة</strong>
          <span>
            {view === 'grid'
              ? 'اضغط على أي صورة لتعديلها أو تغيير نصها البديل.'
              : 'وضع الجدول: يمكنك تحديد عدة صور للحذف أو التعديل الجماعي.'}
          </span>
        </div>
        <div className="cp-media-gallery__actions">
          {totalPages > 1 ? (
            <span className="cp-media-gallery__page">
              الصفحة {page} من {totalPages}
            </span>
          ) : null}
          <button
            aria-pressed={view === 'table'}
            className="cp-media-gallery__toggle"
            type="button"
            onClick={() => setView((current) => (current === 'grid' ? 'table' : 'grid'))}
          >
            {view === 'grid' ? 'عرض الجدول' : 'عرض الصور'}
          </button>
        </div>
      </div>

      {view === 'grid' ? (
        <div className="cp-media-gallery__grid">
          {docs.map((doc) => {
            const source = thumbnailOf(doc)
            const label = labelOf(doc)
            const dimensions =
              doc.width && doc.height ? `${doc.width}×${doc.height}` : null
            return (
              <Link
                key={doc.id}
                aria-label={`تعديل الصورة: ${label}`}
                className="cp-media-card"
                href={`${adminRoute}/collections/media/${encodeURIComponent(String(doc.id))}`}
              >
                <span className="cp-media-card__thumb">
                  {source ? (
                    <img alt={label} decoding="async" loading="lazy" src={source} />
                  ) : (
                    <span className="cp-media-card__placeholder">لا توجد صورة</span>
                  )}
                </span>
                <span className="cp-media-card__body">
                  <strong className="cp-media-card__alt" title={label}>
                    {label}
                  </strong>
                  <span className="cp-media-card__meta">
                    {doc.filename}
                    {dimensions ? ` · ${dimensions}` : null}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
