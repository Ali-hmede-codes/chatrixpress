'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import { Play } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

type VideoItem = {
  filename?: string | null
  filesize?: number | null
  id: number | string
  mimeType?: string | null
  title?: string | null
  url?: string | null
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

/**
 * Card view for the admin Videos tab. Payload's table remains underneath for
 * table mode and for relation-picker drawers in the article editor.
 */
export function VideoGallery() {
  const { data } = useListQuery()
  const { config } = useConfig()
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const docs = (data?.docs ?? []) as unknown as VideoItem[]

  if (docs.length === 0) return null

  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const total = data?.totalDocs ?? docs.length
  const page = data?.page ?? 1
  const totalPages = data?.totalPages ?? 1

  return (
    <section className="cp-video-gallery" data-view={view} aria-label="معرض الفيديوهات">
      <div className="cp-video-gallery__header">
        <div>
          <strong>الفيديوهات: {total}</strong>
          <span>
            {view === 'cards'
              ? 'اضغط على أي فيديو لتعديل عنوانه أو استبدال الملف.'
              : 'وضع الجدول: يمكنك تحديد عدة فيديوهات للإجراءات الجماعية.'}
          </span>
        </div>
        <div className="cp-video-gallery__actions">
          {totalPages > 1 ? (
            <span className="cp-video-gallery__page">
              الصفحة {page} من {totalPages}
            </span>
          ) : null}
          <button
            aria-pressed={view === 'table'}
            className="cp-video-gallery__toggle"
            type="button"
            onClick={() => setView((current) => (current === 'cards' ? 'table' : 'cards'))}
          >
            {view === 'cards' ? 'عرض الجدول' : 'عرض البطاقات'}
          </button>
        </div>
      </div>

      {view === 'cards' ? (
        <div className="cp-video-grid">
          {docs.map((doc) => {
            const title = doc.title?.trim() || doc.filename || 'فيديو'
            const size = formatSize(doc.filesize)
            return (
              <Link
                key={doc.id}
                aria-label={`تعديل الفيديو: ${title}`}
                className="cp-video-card"
                href={`${adminRoute}/collections/videos/${encodeURIComponent(String(doc.id))}`}
              >
                <span className="cp-video-card__preview">
                  <span className="cp-video-card__play" aria-hidden="true">
                    <Play fill="currentColor" size={24} strokeWidth={1.5} />
                  </span>
                  <span className="cp-video-card__format">{formatLabel(doc)}</span>
                </span>
                <span className="cp-video-card__body">
                  <strong title={title}>{title}</strong>
                  {doc.filename ? (
                    <span className="cp-video-card__meta" dir="ltr">
                      {doc.filename}
                    </span>
                  ) : null}
                  {size ? (
                    <span className="cp-video-card__meta" dir="ltr">
                      {size}
                    </span>
                  ) : null}
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
