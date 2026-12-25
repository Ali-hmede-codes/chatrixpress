'use client'

import { FileText } from 'lucide-react'

import { ListShell, RecordCard, useAdminList } from './ListShell'

type PageItem = {
  _status?: string | null
  id: number | string
  slug?: string | null
  title?: string | null
  updatedAt?: string | null
}

/** Card view for the Pages tab; table mode keeps selection and bulk actions. */
export function PageGallery() {
  const { docs, total, adminRoute } = useAdminList<PageItem>()
  if (docs.length === 0) return null

  return (
    <ListShell summary={`الصفحات: ${total}`}>
      {docs.map((doc) => {
        const title = doc.title?.trim() || 'صفحة بلا عنوان'
        const isDraft = doc._status === 'draft'
        const updated = doc.updatedAt?.slice(0, 10)
        return (
          <RecordCard
            key={doc.id}
            href={`${adminRoute}/collections/pages/${encodeURIComponent(String(doc.id))}`}
            label={`تعديل الصفحة: ${title}`}
            lead={<FileText size={18} strokeWidth={1.8} />}
            title={title}
            badge={isDraft ? 'مسودة' : 'منشورة'}
            badgeTone={isDraft ? 'warning' : 'success'}
          >
            {doc.slug ? (
              <span className="cp-card__line">
                <bdi dir="ltr">/{doc.slug}</bdi>
              </span>
            ) : null}
            {updated ? (
              <span className="cp-card__meta">
                آخر تحديث: <bdi dir="ltr">{updated}</bdi>
              </span>
            ) : null}
          </RecordCard>
        )
      })}
    </ListShell>
  )
}
