'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import { ArrowLeftRight, ClipboardList, Inbox, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

type RecordKind = 'forms' | 'form-submissions' | 'redirects' | 'search'

type SubmissionField = {
  field?: string | null
  value?: string | null
}

type RecordItem = {
  _status?: string | null
  createdAt?: string | null
  categoryTitle?: string | null
  excerpt?: string | null
  fields?: unknown[] | null
  form?:
    | number
    | string
    | {
        id?: number | string
        title?: string | null
      }
    | null
  from?: string | null
  id: number | string
  publishedAt?: string | null
  submissionData?: SubmissionField[] | null
  submitButtonLabel?: string | null
  title?: string | null
  to?: string | null
  type?: string | null
  updatedAt?: string | null
}

type RecordGalleryProps = {
  kind?: RecordKind
}

const KIND_LABELS: Record<
  RecordKind,
  { count: (total: number) => string; instruction: string; tableInstruction: string; emptyTitle: string }
> = {
  forms: {
    count: (total) => `النماذج: ${total}`,
    instruction: 'اضغط على أي نموذج لتعديل حقوله أو زر إرساله.',
    tableInstruction: 'وضع الجدول: يمكنك تحديد عدة نماذج للإجراءات الجماعية.',
    emptyTitle: 'نموذج بلا عنوان',
  },
  'form-submissions': {
    count: (total) => `رسائل النماذج: ${total}`,
    instruction: 'اضغط على أي رسالة لعرض محتواها كاملًا.',
    tableInstruction: 'وضع الجدول: يمكنك تحديد عدة رسائل للإجراءات الجماعية.',
    emptyTitle: 'رسالة نموذج',
  },
  redirects: {
    count: (total) => `التحويلات: ${total}`,
    instruction: 'اضغط على أي تحويل لتعديل مساره أو نوعه.',
    tableInstruction: 'وضع الجدول: يمكنك تحديد عدة تحويلات للإجراءات الجماعية.',
    emptyTitle: 'تحويل',
  },
  search: {
    count: (total) => `فهرس البحث: ${total}`,
    instruction: 'اضغط على أي نتيجة لفتح سجلها، أو استخدم زر إعادة الفهرسة أعلاه.',
    tableInstruction: 'وضع الجدول: يمكنك تحديد عدة نتائج للإجراءات الجماعية.',
    emptyTitle: 'نتيجة بحث',
  },
}

const KIND_ICONS = {
  forms: ClipboardList,
  'form-submissions': Inbox,
  redirects: ArrowLeftRight,
  search: Search,
}

let formTitlesPromise: Promise<Record<string, string>> | undefined

function loadFormTitles(apiRoute: string): Promise<Record<string, string>> {
  if (!formTitlesPromise) {
    formTitlesPromise = fetch(`${apiRoute}/forms?limit=200&depth=0&sort=title`, {
      credentials: 'include',
    })
      .then((response) => (response.ok ? response.json() : { docs: [] }))
      .then((result: { docs?: Array<{ id?: number | string; title?: string }> }) => {
        const titles: Record<string, string> = {}
        for (const form of result.docs ?? []) {
          if (
            (typeof form.id === 'number' || typeof form.id === 'string') &&
            typeof form.title === 'string' &&
            form.title.trim()
          ) {
            titles[String(form.id)] = form.title.trim()
          }
        }
        return titles
      })
      .catch(() => ({}))
  }
  return formTitlesPromise
}

function formTitleOf(doc: RecordItem, titles: Record<string, string>): string {
  if (doc.form && typeof doc.form === 'object' && doc.form.title) return doc.form.title
  if (doc.form !== undefined && doc.form !== null) {
    const title = titles[String(doc.form)]
    if (title) return title
  }
  return 'رسالة نموذج'
}

function submissionPreview(doc: RecordItem): string {
  return (doc.submissionData ?? [])
    .map((item) => item?.value?.trim())
    .filter((value): value is string => Boolean(value))
    .slice(0, 2)
    .join(' · ')
}

function redirectTypeLabel(type: string | null | undefined): string {
  if (type === '301') return 'دائم 301'
  if (type === '302') return 'مؤقت 302'
  return type || 'تحويل'
}

/**
 * Shared card view for the remaining plugin/management collections. The
 * default Payload table stays in the DOM and is restored for table mode and
 * for relation drawers.
 */
export function RecordGallery({ kind = 'forms' }: RecordGalleryProps) {
  const { data } = useListQuery()
  const { config } = useConfig()
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const [formTitles, setFormTitles] = useState<Record<string, string>>({})
  const docs = (data?.docs ?? []) as unknown as RecordItem[]

  useEffect(() => {
    if (kind !== 'form-submissions') return
    const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')
    let active = true
    void loadFormTitles(apiRoute).then((next) => {
      if (active) setFormTitles(next)
    })
    return () => {
      active = false
    }
  }, [config?.routes?.api, kind])

  if (docs.length === 0) return null

  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const total = data?.totalDocs ?? docs.length
  const meta = KIND_LABELS[kind]
  const Icon = KIND_ICONS[kind]

  return (
    <section
      aria-label={meta.count(total)}
      className={`cp-record-gallery cp-record-gallery--${kind}`}
      data-view={view}
    >
      <div className="cp-record-gallery__header">
        <div>
          <strong>{meta.count(total)}</strong>
          <span>{view === 'cards' ? meta.instruction : meta.tableInstruction}</span>
        </div>
        <div className="cp-record-gallery__actions">
          <button
            aria-pressed={view === 'table'}
            className="cp-record-gallery__toggle"
            type="button"
            onClick={() => setView((current) => (current === 'cards' ? 'table' : 'cards'))}
          >
            {view === 'cards' ? 'عرض الجدول' : 'عرض البطاقات'}
          </button>
        </div>
      </div>

      {view === 'cards' ? (
        <div className="cp-record-grid">
          {docs.map((doc) => {
            let title = meta.emptyTitle
    let badge: string | null = null
    let secondary: string | null = null
    let metaLine: string | null = null

            if (kind === 'forms') {
              title = doc.title?.trim() || meta.emptyTitle
              badge = Array.isArray(doc.fields) ? `حقول: ${doc.fields.length}` : null
              secondary = doc.submitButtonLabel?.trim()
                ? `زر الإرسال: ${doc.submitButtonLabel.trim()}`
                : null
              metaLine = doc.updatedAt?.slice(0, 10) || null
            } else if (kind === 'form-submissions') {
              title = formTitleOf(doc, formTitles)
              secondary = submissionPreview(doc) || null
              metaLine = doc.createdAt?.slice(0, 10) || null
            } else if (kind === 'search') {
              title = doc.title?.trim() || meta.emptyTitle
              badge = doc.categoryTitle?.trim() || null
              secondary = doc.excerpt?.trim() || null
              metaLine = doc.publishedAt?.slice(0, 10) || null
            } else {
              title = doc.from?.trim() || meta.emptyTitle
              secondary = doc.to?.trim() || null
              badge = redirectTypeLabel(doc.type)
              metaLine = doc.updatedAt?.slice(0, 10) || null
            }

            return (
              <Link
                key={doc.id}
                aria-label={`تعديل ${title}`}
                className="cp-record-card"
                href={`${adminRoute}/collections/${kind}/${encodeURIComponent(String(doc.id))}`}
              >
                <span className="cp-record-card__icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.8} />
                </span>
                <span className="cp-record-card__body">
                  <span className="cp-record-card__heading">
                    <strong
                      dir={kind === 'redirects' ? 'ltr' : undefined}
                      title={title}
                    >
                      {title}
                    </strong>
                    {badge ? <span className="cp-record-card__badge">{badge}</span> : null}
                  </span>
                  {secondary ? (
                    <span
                      className={`cp-record-card__secondary ${
                        kind === 'redirects' ? 'cp-record-card__path' : ''
                      }`}
                      dir={kind === 'redirects' ? 'ltr' : 'auto'}
                    >
                      {kind === 'redirects' ? '← ' : null}
                      {secondary}
                    </span>
                  ) : null}
                  {metaLine ? (
                    <span className="cp-record-card__meta" dir="ltr">
                      {metaLine}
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
