'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import { FolderTree, Tag } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

type TaxonomyKind = 'categories' | 'tags'

type ParentReference =
  | number
  | string
  | {
      id?: number | string
      title?: string | null
    }
  | null

type TaxonomyItem = {
  aliases?: string[] | null
  breadcrumbs?:
    | Array<{
        label?: string | null
      }>
    | null
  description?: string | null
  id: number | string
  parent?: ParentReference
  slug?: string | null
  title?: string | null
}

type TaxonomyGalleryProps = {
  kind?: TaxonomyKind
}

function parentLabelOf(doc: TaxonomyItem): string | null {
  if (!doc.parent) return null
  if (typeof doc.parent === 'object' && doc.parent.title) return doc.parent.title
  const crumbs = Array.isArray(doc.breadcrumbs) ? doc.breadcrumbs : []
  const parentCrumb = crumbs.length > 1 ? crumbs[crumbs.length - 2] : null
  if (parentCrumb?.label) return parentCrumb.label
  return 'تصنيف فرعي'
}

function aliasesOf(doc: TaxonomyItem): string[] {
  if (!Array.isArray(doc.aliases)) return []
  return doc.aliases.filter((alias): alias is string => typeof alias === 'string' && alias.trim().length > 0)
}

/**
 * Card view for the Categories and Tags collections. Like the Media gallery,
 * it sits in beforeListTable and leaves Payload's table available through the
 * view toggle and in relation-picker drawers.
 */
export function TaxonomyGallery({ kind = 'categories' }: TaxonomyGalleryProps) {
  const { data } = useListQuery()
  const { config } = useConfig()
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const docs = (data?.docs ?? []) as unknown as TaxonomyItem[]

  if (docs.length === 0) return null

  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const total = data?.totalDocs ?? docs.length
  const page = data?.page ?? 1
  const totalPages = data?.totalPages ?? 1
  const isCategories = kind === 'categories'
  const Icon = isCategories ? FolderTree : Tag

  return (
    <section className={`cp-taxonomy-gallery cp-taxonomy-gallery--${kind}`} data-view={view}>
      <div className="cp-taxonomy-gallery__header">
        <div>
          <strong>{isCategories ? `التصنيفات: ${total}` : `الوسوم: ${total}`}</strong>
          <span>
            {view === 'cards'
              ? isCategories
                ? 'اضغط على أي تصنيف لتعديله أو إضافة تصنيف فرعي تحته.'
                : 'اضغط على أي وسم لتعديل وصفه وكلماته البديلة.'
              : 'وضع الجدول: يمكنك تحديد عدة عناصر للإجراءات الجماعية.'}
          </span>
        </div>
        <div className="cp-taxonomy-gallery__actions">
          {totalPages > 1 ? (
            <span className="cp-taxonomy-gallery__page">
              الصفحة {page} من {totalPages}
            </span>
          ) : null}
          <button
            aria-pressed={view === 'table'}
            className="cp-taxonomy-gallery__toggle"
            type="button"
            onClick={() => setView((current) => (current === 'cards' ? 'table' : 'cards'))}
          >
            {view === 'cards' ? 'عرض الجدول' : 'عرض البطاقات'}
          </button>
        </div>
      </div>

      {view === 'cards' ? (
        <div className="cp-taxonomy-grid">
          {docs.map((doc) => {
            const title = doc.title?.trim() || (isCategories ? 'تصنيف' : 'وسم')
            const parentLabel = parentLabelOf(doc)
            const aliases = aliasesOf(doc)
            const slug = doc.slug?.trim()
            const showSlug = Boolean(slug && slug !== title)
            return (
              <Link
                key={doc.id}
                aria-label={`تعديل ${isCategories ? 'التصنيف' : 'الوسم'}: ${title}`}
                className="cp-taxonomy-card"
                href={`${adminRoute}/collections/${kind}/${encodeURIComponent(String(doc.id))}`}
              >
                <span className="cp-taxonomy-card__icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.8} />
                </span>
                <span className="cp-taxonomy-card__body">
                  <span className="cp-taxonomy-card__heading">
                    <strong>{title}</strong>
                    {!isCategories && aliases.length > 0 ? (
                      <span className="cp-taxonomy-card__kind">
                        {aliases.length} بدائل
                      </span>
                    ) : null}
                  </span>

                  {showSlug ? (
                    <span className="cp-taxonomy-card__slug">{slug}</span>
                  ) : null}

                  {doc.description ? (
                    <span className="cp-taxonomy-card__description">{doc.description}</span>
                  ) : (
                    <span className="cp-taxonomy-card__description cp-taxonomy-card__description--empty">
                      لا يوجد وصف بعد
                    </span>
                  )}

                  {isCategories && parentLabel ? (
                    <span className="cp-taxonomy-card__parent">داخل: {parentLabel}</span>
                  ) : null}

                  {!isCategories && aliases.length > 0 ? (
                    <span className="cp-taxonomy-card__aliases">
                      {aliases.slice(0, 3).map((alias) => (
                        <span key={alias} className="cp-taxonomy-chip">
                          {alias}
                        </span>
                      ))}
                      {aliases.length > 3 ? (
                        <span className="cp-taxonomy-chip cp-taxonomy-chip--more">
                          +{aliases.length - 3}
                        </span>
                      ) : null}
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
