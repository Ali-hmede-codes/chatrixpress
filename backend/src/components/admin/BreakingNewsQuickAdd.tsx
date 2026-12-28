'use client'

import { useAuth, useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { AttachmentPreview, BreakingNewsForm, type Attachment, type BreakingNewsValues } from './BreakingNewsForm'

type QuickNewsRow = {
  id: string
  headline: string
  url: string | null
  addedAt: string | null
  breaking: boolean
  attachment: Attachment | null
}

type ApiError = { error?: unknown }

const QUICK_NEWS_TTL_MS = 24 * 60 * 60 * 1000

function readAttachment(record: Record<string, unknown>): Attachment | null {
  for (const type of ['video', 'image'] as const) {
    const file = record[type] as { id?: number; url?: string; thumbnailURL?: string } | null
    if (file && typeof file === 'object' && file.id && file.url) {
      return { type, id: file.id, url: file.thumbnailURL || file.url }
    }
  }
  return null
}

function normalizeRows(value: unknown): QuickNewsRow[] {
  if (!Array.isArray(value)) return []
  return value
    .flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return []
      const record = entry as Record<string, unknown>
      if (typeof record.id !== 'string' && typeof record.id !== 'number') return []
      const headline = typeof record.headline === 'string' ? record.headline.trim() : ''
      if (!headline) return []
      return [
        {
          id: String(record.id),
          headline,
          url: typeof record.url === 'string' && record.url.trim() ? record.url.trim() : null,
          addedAt: typeof record.addedAt === 'string' ? record.addedAt : null,
          breaking: record.breaking !== false,
          attachment: readAttachment(record),
        },
      ]
    })
    .sort((left, right) => {
      const leftTime = left.addedAt ? Date.parse(left.addedAt) : 0
      const rightTime = right.addedAt ? Date.parse(right.addedAt) : 0
      return rightTime - leftTime
    })
}

function remainingLabel(addedAt: string | null): string {
  if (!addedAt) return ''
  const addedMs = Date.parse(addedAt)
  if (!Number.isFinite(addedMs)) return ''
  const remainingMs = addedMs + QUICK_NEWS_TTL_MS - Date.now()
  if (remainingMs <= 0) return 'منتهي الصلاحية'
  const totalMinutes = Math.ceil(remainingMs / (60 * 1000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours <= 0) return `يُحذف تلقائيًا خلال ${minutes} د`
  if (minutes === 0) return `يُحذف تلقائيًا خلال ${hours} س`
  return `يُحذف تلقائيًا خلال ${hours} س ${minutes} د`
}

async function readError(response: Response): Promise<string> {
  const result = (await response.json().catch(() => null)) as ApiError | null
  return typeof result?.error === 'string'
    ? result.error
    : 'تعذّر تنفيذ الطلب الآن. حاول مرة أخرى.'
}

/**
 * One self-contained block for quick headlines, breaking or normal: add, edit and delete rows.
 * Every action posts immediately and reloads the saved admin document, so the
 * hidden items field (and the homepage cache) always stay in sync.
 *
 * Do not wrap these controls in a `<form>`: Payload's global edit view already
 * owns the outer `<form>`, and nested forms break HTML parsing / hydration
 * (React error #418) in production. Buttons use type="button" and inputs handle
 * the Enter key explicitly instead.
 */
export function BreakingNewsQuickAdd() {
  const { config } = useConfig()
  const { user } = useAuth()
  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')
  const [items, setItems] = useState<QuickNewsRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadItems() {
      try {
        const response = await fetch(`${apiRoute}/globals/breaking-news?depth=1`, {
          credentials: 'include',
          cache: 'no-store',
        })
        if (!response.ok) throw new Error(await readError(response))
        const document = (await response.json()) as { items?: unknown }
        if (!active) return
        setItems(normalizeRows(document.items))
        setLoadError('')
      } catch (loadFailure) {
        if (!active) return
        setLoadError(
          loadFailure instanceof Error && loadFailure.message
            ? loadFailure.message
            : 'تعذّر تحميل الأخبار الحالية.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadItems()
    return () => {
      active = false
    }
  }, [apiRoute])

  /** Resolves to an error message, or null after a save (the page then reloads). */
  async function postAction(path: string, body: Record<string, unknown>): Promise<string | null> {
    try {
      const response = await fetch(`${apiRoute}/breaking-news/${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) return await readError(response)
    } catch {
      return 'تعذّر الاتصال بالخادم. حاول مرة أخرى.'
    }
    window.location.reload()
    return null
  }

  function save(path: string, values: BreakingNewsValues, id?: string) {
    const { attachment, headline, url, breaking } = values
    return postAction(path, {
      id,
      headline,
      url: url || undefined,
      breaking,
      image: attachment?.type === 'image' ? attachment.id : null,
      video: attachment?.type === 'video' ? attachment.id : null,
    })
  }

  async function handleDelete(id: string) {
    if (!window.confirm('هل تريد حذف هذا الخبر؟')) return
    setBusy(true)
    setError('')
    const failure = await postAction('quick-delete', { id })
    if (failure === null) return
    setError(failure)
    setBusy(false)
  }

  return (
    <section className="cp-breaking cp-breaking-quick-add" aria-labelledby="cp-breaking-quick-add-title">
      <div className="cp-breaking__head">
        <h2 id="cp-breaking-quick-add-title">إدارة الأخبار العاجلة</h2>
        <p>
          اختر «عاجل» أو «خبر عادي»، واكتب النص، وأضف صورة أو فيديو إن أردت. يظهر الخبر في
          الشريطين حسب إعدادات الصفحة الرئيسية، ويُحذف تلقائيًا بعد 24 ساعة.
        </p>
        {user?.role === 'admin' ? (
          <p>
            <a href={`${adminRoute}/globals/homepage`}>
              إعدادات شريط «على مدار الساعة»: الشكل والترتيب وعدد الأخبار
            </a>
          </p>
        ) : null}
      </div>

      <BreakingNewsForm
        apiRoute={apiRoute}
        label="إضافة خبر"
        submitLabel="إضافة فورًا"
        onSubmit={(values) => save('quick-add', values)}
      />

      {error ? (
        <p className="cp-breaking__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="cp-breaking__existing">
        <div className="cp-breaking__existing-head">
          <h3>الأخبار الحالية</h3>
          {!loading && !loadError ? (
            <span>{items.length > 0 ? `${items.length} أخبار نشطة` : ''}</span>
          ) : null}
        </div>

        {loading ? <p className="cp-breaking__empty">جارٍ تحميل الأخبار…</p> : null}
        {!loading && loadError ? (
          <p className="cp-breaking__error" role="alert">
            {loadError}
          </p>
        ) : null}
        {!loading && !loadError && items.length === 0 ? (
          <p className="cp-breaking__empty">لا توجد أخبار حالية.</p>
        ) : null}

        {!loading && !loadError && items.length > 0 ? (
          <ul className="cp-breaking__list">
            {items.map((item) => {
              const isEditing = editingId === item.id
              return (
                <li key={item.id} className="cp-breaking__item">
                  {isEditing ? (
                    <BreakingNewsForm
                      apiRoute={apiRoute}
                      initial={{ ...item, url: item.url ?? '' }}
                      label="تعديل الخبر"
                      submitLabel="حفظ التعديل"
                      onSubmit={(values) => save('quick-update', values, item.id)}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <>
                      {item.attachment ? <AttachmentPreview {...item.attachment} /> : null}
                      <div className="cp-breaking__item-copy">
                        <span className={`cp-breaking__tag${item.breaking ? ' is-breaking' : ''}`}>
                          {item.breaking ? 'عاجل' : 'خبر عادي'}
                        </span>
                        <strong>{item.headline}</strong>
                        <div className="cp-breaking__item-meta">
                          {item.url ? <span dir="ltr">{item.url}</span> : <span>بدون رابط</span>}
                          <span>{remainingLabel(item.addedAt)}</span>
                        </div>
                      </div>
                      <div className="cp-breaking__item-actions">
                        <button
                          type="button"
                          className="cp-breaking__action"
                          onClick={() => {
                            setEditingId(item.id)
                            setError('')
                          }}
                          disabled={busy}
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          className="cp-breaking__action cp-breaking__action--delete"
                          onClick={() => void handleDelete(item.id)}
                          disabled={busy}
                        >
                          حذف
                        </button>
                      </div>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
