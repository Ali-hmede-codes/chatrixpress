'use client'

import { useConfig, useFormModified } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import type { BriefStatus } from '@/features/news-brief/endpoints'
import { briefCountLabel } from '@/features/news-brief/lib/brief'
import { formatListTime } from '@/lib/format'

type Answer = {
  error?: string
  status?: BriefStatus
  result?: { status: string; count?: number; sent?: boolean }
}

const CONNECTION_ERROR = 'تعذّر الاتصال بالخادم. حاول مرة أخرى.'

function refreshMessage({ result }: Answer): string {
  if (result?.status !== 'created') return 'لا يوجد خبر «عاجل» جديد مطابق منذ آخر موجز، فلم يتغير شيء.'
  const made = `أُعدّ موجز جديد: ${briefCountLabel(result.count ?? 0)}.`
  return result.sent ? `${made} وسيُرسل إلى الربط الخارجي خلال ثوانٍ.` : `${made} ولم يُرسل إلى الخارج.`
}

/**
 * Current brief, next time and «refresh now». Buttons are type="button":
 * Payload's edit view already owns the surrounding form.
 */
export function NewsBriefPanel() {
  const { config } = useConfig()
  const modified = useFormModified()
  const base = `${(config?.routes?.api || '/api').replace(/\/+$/, '')}/globals/news-brief`
  const [status, setStatus] = useState<BriefStatus | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const request = useCallback(
    async (path: string, body?: unknown): Promise<Answer | null> => {
      try {
        const response = await fetch(`${base}/${path}`, {
          method: path === 'status' ? 'GET' : 'POST',
          credentials: 'include',
          cache: 'no-store',
          ...(body === undefined
            ? {}
            : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        })
        const answer = (await response.json()) as Answer
        if (response.ok) return answer
        setNotice({ ok: false, text: answer.error || CONNECTION_ERROR })
      } catch {
        setNotice({ ok: false, text: CONNECTION_ERROR })
      }
      return null
    },
    [base],
  )

  // Also after a save, which turns `modified` off and may change the next time.
  useEffect(() => {
    if (modified) return
    void request('status').then((answer) => {
      if (answer) setStatus(answer as unknown as BriefStatus)
    })
  }, [modified, request])

  async function act(path: string, body?: unknown): Promise<Answer | null> {
    setBusy(true)
    setNotice(null)
    const answer = await request(path, body)
    if (answer?.status) setStatus(answer.status)
    setBusy(false)
    return answer
  }

  async function refresh() {
    const answer = await act('refresh')
    if (answer) setNotice({ ok: true, text: refreshMessage(answer) })
  }

  async function remove(itemId: string) {
    if (!window.confirm('هل تريد حذف هذا الخبر من الموجز؟')) return
    if (await act('remove-item', { briefId: status?.current?.id, itemId })) {
      setNotice({ ok: true, text: 'حُذف الخبر من الموجز.' })
    }
  }

  const time = (value: string) => formatListTime(value, { timeZone: status?.timeZone })
  const current = status?.current

  return (
    <section className="cp-breaking cp-brief">
      <div className="cp-breaking__head">
        <h2>الموجز الحالي</h2>
        {status ? (
          <p>
            {current
              ? `${briefCountLabel(current.items.length)}، أُعدّ ${time(current.createdAt)}.`
              : 'لا يوجد موجز بعد.'}{' '}
            {status.nextAt ? `الموعد التالي: ${time(status.nextAt)}.` : 'الموجز متوقف الآن.'}{' '}
            {status.enabled && status.emptyCheckAt
              ? `لم يوجد خبر جديد مطابق عند ${time(status.emptyCheckAt)}.`
              : ''}
          </p>
        ) : (
          <p>جارٍ التحميل…</p>
        )}
      </div>

      <button
        type="button"
        className="cp-breaking__action cp-breaking__action--primary"
        disabled={busy || modified || !status?.enabled}
        onClick={() => void refresh()}
      >
        {busy ? 'انتظر…' : 'تحديث الموجز الآن'}
      </button>
      <p className={`cp-webhook__notice${notice?.ok ? ' cp-webhook__notice--ok' : ''}`} role="status">
        {modified ? 'احفظ التعديلات أولًا ليعمل التحديث بها.' : notice?.text}
      </p>

      {current ? (
        <details className="cp-brief__items">
          <summary>أخبار الموجز الحالي</summary>
          <ul className="cp-breaking__list">
            {current.items.map((item) => (
              <li key={item.id} className="cp-breaking__item">
                <div className="cp-breaking__item-copy">
                  <strong>{item.headline}</strong>
                  <div className="cp-breaking__item-meta">
                    {item.addedAt ? <span>{time(item.addedAt)}</span> : null}
                    {item.url ? <span dir="ltr">{item.url}</span> : null}
                  </div>
                </div>
                <div className="cp-breaking__item-actions">
                  <button
                    type="button"
                    className="cp-breaking__action cp-breaking__action--delete"
                    disabled={busy}
                    onClick={() => void remove(item.id)}
                  >
                    حذف من الموجز
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  )
}
