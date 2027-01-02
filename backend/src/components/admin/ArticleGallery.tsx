'use client'

import { Link } from '@payloadcms/ui'
import { ImageOff } from 'lucide-react'

import { formatDateTime } from '@/lib/format'
import { ListShell, useAdminList } from './ListShell'
import { useMediaThumbnails } from './useMediaThumbnails'
import { relationIdOf, useCategories } from './useCategories'

type ArticleItem = {
  id: number | string
  title?: string | null
  authorName?: string | null
  category?: unknown
  coverImage?: unknown
  _status?: string | null
  breaking?: boolean | null
  updatedAt?: string | null
  publishedAt?: string | null
}

/** Article rows with their photo. Selecting many at once stays in the table view. */
export function ArticleGallery() {
  const { docs, total, adminRoute, apiRoute } = useAdminList<ArticleItem>()
  const pictures = useMediaThumbnails(
    docs.map((doc) => relationIdOf(doc.coverImage)),
    apiRoute,
  )
  const { categories } = useCategories()
  if (docs.length === 0) return null

  const categoryTitles = new Map(
    (categories ?? []).map((category) => [String(category.id), category.title]),
  )

  return (
    <ListShell summary={`المقالات: ${total}`} layout="rows">
      {docs.map((doc) => {
        const title = doc.title?.trim() || 'مقال بلا عنوان'
        const picture = pictures[relationIdOf(doc.coverImage) ?? '']
        const published = doc._status === 'published'
        const date = (published && doc.publishedAt) || doc.updatedAt
        const meta = [
          categoryTitles.get(relationIdOf(doc.category) ?? ''),
          doc.authorName?.trim(),
          date ? formatDateTime(date) : '',
        ].filter(Boolean)
        return (
          <Link
            key={doc.id}
            aria-label={`تعديل المقال: ${title}`}
            className="cp-article"
            href={`${adminRoute}/collections/articles/${encodeURIComponent(String(doc.id))}`}
            prefetch={false}
          >
            <span className="cp-article__photo" aria-hidden="true">
              {picture ? (
                <img alt="" decoding="async" loading="lazy" src={picture} />
              ) : (
                <ImageOff size={20} strokeWidth={1.7} />
              )}
            </span>
            <span className="cp-article__copy">
              <strong>{title}</strong>
              <span className="cp-article__meta">
                <span className={`cp-badge cp-badge--${published ? 'success' : 'warning'}`}>
                  {published ? 'منشور' : 'مسودة'}
                </span>
                {doc.breaking ? <span className="cp-badge cp-badge--danger">عاجل</span> : null}
                <span>{meta.join(' · ')}</span>
              </span>
            </span>
          </Link>
        )
      })}
    </ListShell>
  )
}
