'use client'

import { FolderTree, Tag } from 'lucide-react'

import { ListShell, RecordCard, useAdminList } from './ListShell'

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

/** Card view shared by the Categories and Tags tabs. */
export function TaxonomyGallery({ kind = 'categories' }: TaxonomyGalleryProps) {
  const { docs, total, adminRoute } = useAdminList<TaxonomyItem>()
  if (docs.length === 0) return null

  const isCategories = kind === 'categories'
  const Icon = isCategories ? FolderTree : Tag

  return (
    <ListShell summary={isCategories ? `التصنيفات: ${total}` : `الوسوم: ${total}`}>
      {docs.map((doc) => {
        const title = doc.title?.trim() || (isCategories ? 'تصنيف' : 'وسم')
        const parentLabel = isCategories ? parentLabelOf(doc) : null
        const aliases = isCategories ? [] : aliasesOf(doc)
        const slug = doc.slug?.trim()
        return (
          <RecordCard
            key={doc.id}
            href={`${adminRoute}/collections/${kind}/${encodeURIComponent(String(doc.id))}`}
            label={`تعديل ${isCategories ? 'التصنيف' : 'الوسم'}: ${title}`}
            lead={<Icon size={18} strokeWidth={1.8} />}
            title={title}
            badge={parentLabel ? `داخل: ${parentLabel}` : null}
          >
            {slug && slug !== title ? (
              <span className="cp-card__meta" dir="auto">
                {slug}
              </span>
            ) : null}
            <span className="cp-card__line">{doc.description || 'لا يوجد وصف بعد'}</span>
            {aliases.length > 0 ? (
              <span className="cp-card__chips">
                {aliases.slice(0, 3).map((alias) => (
                  <span key={alias} className="cp-badge cp-badge--neutral">
                    {alias}
                  </span>
                ))}
                {aliases.length > 3 ? (
                  <span className="cp-badge cp-badge--neutral">+{aliases.length - 3}</span>
                ) : null}
              </span>
            ) : null}
          </RecordCard>
        )
      })}
    </ListShell>
  )
}
