'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import { LayoutGrid, Rows3 } from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'

/** Documents on the current list page plus the admin route for edit links. */
export function useAdminList<T>() {
  const { data } = useListQuery()
  const { config } = useConfig()
  const docs = (data?.docs ?? []) as unknown as T[]
  return {
    docs,
    total: data?.totalDocs ?? docs.length,
    adminRoute: (config?.routes?.admin || '/admin').replace(/\/+$/, ''),
    apiRoute: (config?.routes?.api || '/api').replace(/\/+$/, ''),
  }
}

type ListShellProps = {
  /** Accessible name and visible count, e.g. "الصفحات: 4". */
  summary: string
  /** `media` uses larger picture tiles, `cards` compact records, `rows` one wide record per line. */
  layout?: 'cards' | 'media' | 'rows'
  children: ReactNode
}

/**
 * Shared frame for the collection card views. It sits in `beforeListTable`;
 * Payload's own table stays in the DOM and returns in table mode and inside
 * relation-picker drawers (admin-lists.css), so columns, selection and bulk
 * actions keep working.
 */
export function ListShell({ summary, layout = 'cards', children }: ListShellProps) {
  const [view, setView] = useState<'cards' | 'table'>('cards')

  return (
    <section className="cp-list" data-view={view} aria-label={summary}>
      <div className="cp-list__bar">
        <p className="cp-list__summary">
          <strong>{summary}</strong>
          {view === 'table' ? <span>حدّد أكثر من عنصر لتنفيذ إجراء جماعي.</span> : null}
        </p>
        <div className="cp-segmented" role="group" aria-label="طريقة العرض">
          <button type="button" aria-pressed={view === 'cards'} onClick={() => setView('cards')}>
            <LayoutGrid size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>بطاقات</span>
          </button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>
            <Rows3 size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>جدول</span>
          </button>
        </div>
      </div>
      {view === 'cards' ? (
        <div className={`cp-cards cp-cards--${layout}`}>{children}</div>
      ) : null}
    </section>
  )
}

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning'

type RecordCardProps = {
  href: string
  /** Accessible name, e.g. "تعديل الصفحة: من نحن". */
  label: string
  /** Icon or initial shown before the text. */
  lead: ReactNode
  title: string
  titleDir?: 'ltr' | 'auto'
  badge?: string | null
  badgeTone?: BadgeTone
  children?: ReactNode
}

/** Compact record card used by every non-visual collection. */
export function RecordCard({
  href,
  label,
  lead,
  title,
  titleDir,
  badge,
  badgeTone = 'neutral',
  children,
}: RecordCardProps) {
  return (
    <Link href={href} aria-label={label} className="cp-card" prefetch={false}>
      <span className="cp-card__lead" aria-hidden="true">
        {lead}
      </span>
      <span className="cp-card__body">
        <span className="cp-card__heading">
          <strong dir={titleDir} title={title}>
            {title}
          </strong>
          {badge ? <span className={`cp-badge cp-badge--${badgeTone}`}>{badge}</span> : null}
        </span>
        {children}
      </span>
    </Link>
  )
}
