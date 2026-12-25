'use client'

import { useAuth, useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

type QuickNewsRow = {
  id: string
  headline: string
  url: string | null
  addedAt: string | null
}

type ApiError = { error?: unknown }

const QUICK_NEWS_TTL_MS = 24 * 60 * 60 * 1000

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
 * One self-contained block for breaking news: add, edit and delete rows.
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
  const [headline, setHeadline] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editHeadline, setEditHeadline] = useState('')
  const [editUrl, setEditUrl] = useState('')

  useEffect(() => {
    let active = true
    async function loadItems() {
      try {
        const response = await fetch(`${apiRoute}/globals/breaking-news?depth=0`, {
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
            : 'تعذّر تحميل الأخبار العاجلة الحالية.',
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

  async function postAction(path: string, body: Record<string, unknown>): Promise<boolean> {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`${apiRoute}/breaking-news/${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) {
        setError(await readError(response))
        setBusy(false)
        return false
      }
      return true
    } catch {
      setError('تعذّر الاتصال بالخادم. حاول مرة أخرى.')
      setBusy(false)
      return false
    }
  }

  async function submitAdd() {
    const cleanHeadline = headline.trim()
    if (!cleanHeadline) {
      setError('اكتب نص الخبر العاجل أولًا.')
      return
    }
    const ok = await postAction('quick-add', {
      headline: cleanHeadline,
      url: url.trim() || undefined,
    })
    if (ok) window.location.reload()
  }

  function startEditing(item: QuickNewsRow) {
    setEditingId(item.id)
    setEditHeadline(item.headline)
    setEditUrl(item.url || '')
    setError('')
  }

  function cancelEditing() {
    setEditingId(null)
    setEditHeadline('')
    setEditUrl('')
  }

  async function submitEdit(id: string) {
    const cleanHeadline = editHeadline.trim()
    if (!cleanHeadline) {
      setError('اكتب نص الخبر العاجل أولًا.')
      return
    }
    const ok = await postAction('quick-update', {
      id,
      headline: cleanHeadline,
      url: editUrl.trim() || undefined,
    })
    if (ok) window.location.reload()
  }

  async function handleDelete(id: string) {
    if (!window.confirm('هل تريد حذف هذا الخبر العاجل؟')) return
    const ok = await postAction('quick-delete', { id })
    if (ok) window.location.reload()
  }

  return (
    <section className="cp-breaking cp-breaking-quick-add" aria-labelledby="cp-breaking-quick-add-title">
      <div className="cp-breaking__head">
        <h2 id="cp-breaking-quick-add-title">إدارة الأخبار العاجلة</h2>
        <p>
          أضف خبرًا جديدًا أو عدّل/احذف الأخبار الحالية. يظهر الخبر في الشريطين حسب إعدادات
          الصفحة الرئيسية، ويُحذف تلقائيًا بعد 24 ساعة.
        </p>
        {user?.role === 'admin' ? (
          <p>
            <a href={`${adminRoute}/globals/homepage`}>
              إعدادات شريط «على مدار الساعة»: الشكل والترتيب وعدد الأخبار
            </a>
          </p>
        ) : null}
      </div>

      <div className="cp-breaking__form" role="group" aria-label="إضافة خبر عاجل">
        <label className="cp-breaking__field">
          <span>نص الخبر</span>
          <input
            type="text"
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            placeholder="عاجل: ..."
            maxLength={220}
            disabled={busy}
            autoComplete="off"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void submitAdd()
              }
            }}
          />
        </label>
        <label className="cp-breaking__field">
          <span>الرابط (اختياري)</span>
          <input
            type="text"
           
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="/article/... or https://..."
            maxLength={500}
            disabled={busy}
            autoComplete="off"
            dir="ltr"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void submitAdd()
              }
            }}
          />
        </label>
        <button
          type="button"
          className="cp-breaking__action cp-breaking__action--primary"
          disabled={busy}
          onClick={() => void submitAdd()}
        >
          {busy ? 'جارٍ الحفظ…' : 'إضافة فورًا'}
        </button>
      </div>

      {error ? (
        <p className="cp-breaking__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="cp-breaking__existing">
        <div className="cp-breaking__existing-head">
          <h3>الأخبار العاجلة الحالية</h3>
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
          <p className="cp-breaking__empty">لا توجد أخبار عاجلة حالية.</p>
        ) : null}

        {!loading && !loadError && items.length > 0 ? (
          <ul className="cp-breaking__list">
            {items.map((item) => {
              const isEditing = editingId === item.id
              return (
                <li key={item.id} className="cp-breaking__item">
                  {isEditing ? (
                    <div
                      className="cp-breaking__edit"
                      role="group"
                      aria-label="تعديل الخبر العاجل"
                    >
                      <label className="cp-breaking__field">
                        <span>نص الخبر</span>
                        <input
                          type="text"
                          value={editHeadline}
                          onChange={(event) => setEditHeadline(event.target.value)}
                          maxLength={220}
                          disabled={busy}
                          autoFocus
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              void submitEdit(item.id)
                            }
                          }}
                        />
                      </label>
                      <label className="cp-breaking__field">
                        <span>الرابط (اختياري)</span>
                        <input
                          type="text"
                         
                          value={editUrl}
                          onChange={(event) => setEditUrl(event.target.value)}
                          placeholder="/article/... or https://..."
                          maxLength={500}
                          disabled={busy}
                          dir="ltr"
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              void submitEdit(item.id)
                            }
                          }}
                        />
                      </label>
                      <div className="cp-breaking__item-actions">
                        <button
                          type="button"
                          className="cp-breaking__action cp-breaking__action--primary"
                          disabled={busy}
                          onClick={() => void submitEdit(item.id)}
                        >
                          {busy ? 'جارٍ الحفظ…' : 'حفظ التعديل'}
                        </button>
                        <button
                          type="button"
                          className="cp-breaking__action"
                          onClick={cancelEditing}
                          disabled={busy}
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="cp-breaking__item-copy">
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
                          onClick={() => startEditing(item)}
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
