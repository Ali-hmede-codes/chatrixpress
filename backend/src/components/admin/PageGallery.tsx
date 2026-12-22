'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import { FileText } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

type PageItem = {
  _status?: string | null
  id: number | string
  slug?: string | null
  title?: string | null
  updatedAt?: string | null
}

/**
 * Card view for the admin Pages tab. The default Payload table stays available
 * for columns, selection, and bulk actions.
 */
export function PageGallery() {
  const { data } = useListQuery()
  const { config } = useConfig()
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const docs = (data?.docs ?? []) as unknown as PageItem[]

  if (docs.length === 0) return null

  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const total = data?.totalDocs ?? docs.length

  return (
    <section className="cp-page-gallery" data-view={view} aria-label="الصفحات">
      <div className="cp-page-gallery__header">
        <div>
          <strong>الصفحات: {total}</strong>
          <span>
            {view === 'cards'
              ? 'اضغط على أي صفحة لتعديل محتواها أو نشرها.'
              : 'وضع الجدول: يمكنك تحديد عدة صفحات للإجراءات الجماعية.'}
          </span>
        </div>
        <div className="cp-page-gallery__actions">
          <button
            aria-pressed={view === 'table'}
            className="cp-page-gallery__toggle"
            type="button"
            onClick={() => setView((current) => (current === 'cards' ? 'table' : 'cards'))}
          >
            {view === 'cards' ? 'عرض الجدول' : 'عرض البطاقات'}
          </button>
        </div>
      </div>

      {view === 'cards' ? (
        <div className="cp-page-grid">
          {docs.map((doc) => {
            const title = doc.title?.trim() || 'صفحة بلا عنوان'
            const status = doc._status === 'draft' ? 'draft' : 'published'
            const statusLabel = status === 'draft' ? 'مسودة' : 'منشورة'
            const updated = doc.updatedAt?.slice(0, 10)
            return (
              <Link
                key={doc.id}
                aria-label={`تعديل الصفحة: ${title}`}
                className="cp-page-card"
                href={`${adminRoute}/collections/pages/${encodeURIComponent(String(doc.id))}`}
              >
                <span className="cp-page-card__icon" aria-hidden="true">
                  <FileText size={18} strokeWidth={1.8} />
                </span>
                <span className="cp-page-card__body">
                  <span className="cp-page-card__heading">
                    <strong>{title}</strong>
                    <span className={`cp-page-card__status cp-page-card__status--${status}`}>
                      {statusLabel}
                    </span>
                  </span>
                  {doc.slug ? (
                    <span className="cp-page-card__path" dir="auto">
                      /{doc.slug}
                    </span>
                  ) : null}
                  {updated ? (
                    <span className="cp-page-card__meta">
                      آخر تحديث: <span dir="ltr">{updated}</span>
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
