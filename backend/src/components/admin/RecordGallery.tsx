'use client'

import { ArrowLeftRight, ClipboardList, Inbox, Search } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ListShell, RecordCard, useAdminList } from './ListShell'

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

const KIND_META = {
  forms: { noun: 'النماذج', emptyTitle: 'نموذج بلا عنوان', Icon: ClipboardList },
  'form-submissions': { noun: 'رسائل النماذج', emptyTitle: 'رسالة نموذج', Icon: Inbox },
  redirects: { noun: 'التحويلات', emptyTitle: 'تحويل', Icon: ArrowLeftRight },
  search: { noun: 'فهرس البحث', emptyTitle: 'نتيجة بحث', Icon: Search },
} as const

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

type CardContent = {
  title: string
  badge: string | null
  secondary: string | null
  date: string | null
}

function cardContent(
  kind: RecordKind,
  doc: RecordItem,
  formTitles: Record<string, string>,
): CardContent {
  const { emptyTitle } = KIND_META[kind]
  switch (kind) {
    case 'forms': {
      const submitLabel = doc.submitButtonLabel?.trim()
      return {
        title: doc.title?.trim() || emptyTitle,
        badge: Array.isArray(doc.fields) ? `حقول: ${doc.fields.length}` : null,
        secondary: submitLabel ? `زر الإرسال: ${submitLabel}` : null,
        date: doc.updatedAt?.slice(0, 10) || null,
      }
    }
    case 'form-submissions':
      return {
        title: formTitleOf(doc, formTitles),
        badge: null,
        secondary: submissionPreview(doc) || null,
        date: doc.createdAt?.slice(0, 10) || null,
      }
    case 'search':
      return {
        title: doc.title?.trim() || emptyTitle,
        badge: doc.categoryTitle?.trim() || null,
        secondary: doc.excerpt?.trim() || null,
        date: doc.publishedAt?.slice(0, 10) || null,
      }
    case 'redirects':
      return {
        title: doc.from?.trim() || emptyTitle,
        badge: redirectTypeLabel(doc.type),
        secondary: doc.to?.trim() || null,
        date: doc.updatedAt?.slice(0, 10) || null,
      }
  }
}

/** Card view shared by the plugin and management collections. */
export function RecordGallery({ kind = 'forms' }: RecordGalleryProps) {
  const { docs, total, adminRoute, apiRoute } = useAdminList<RecordItem>()
  const [formTitles, setFormTitles] = useState<Record<string, string>>({})

  useEffect(() => {
    if (kind !== 'form-submissions') return
    let active = true
    void loadFormTitles(apiRoute).then((next) => {
      if (active) setFormTitles(next)
    })
    return () => {
      active = false
    }
  }, [apiRoute, kind])

  if (docs.length === 0) return null

  const { noun, Icon } = KIND_META[kind]
  const isRedirect = kind === 'redirects'

  return (
    <ListShell summary={`${noun}: ${total}`}>
      {docs.map((doc) => {
        const { title, badge, secondary, date } = cardContent(kind, doc, formTitles)
        return (
          <RecordCard
            key={doc.id}
            href={`${adminRoute}/collections/${kind}/${encodeURIComponent(String(doc.id))}`}
            label={`تعديل ${title}`}
            lead={<Icon size={18} strokeWidth={1.8} />}
            title={title}
            titleDir={isRedirect ? 'ltr' : undefined}
            badge={badge}
          >
            {secondary ? (
              <span className="cp-card__line">
                {isRedirect ? 'إلى: ' : null}
                <bdi dir={isRedirect ? 'ltr' : 'auto'}>{secondary}</bdi>
              </span>
            ) : null}
            {date ? (
              <span className="cp-card__meta">
                <bdi dir="ltr">{date}</bdi>
              </span>
            ) : null}
          </RecordCard>
        )
      })}
    </ListShell>
  )
}
