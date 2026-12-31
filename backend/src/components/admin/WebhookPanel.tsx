'use client'

import { useConfig, useDocumentInfo } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import { formatDateTime } from '@/lib/format'

type Delivery = {
  id: string | number
  title?: string | null
  event?: string | null
  status?: string | null
  attempts?: number | null
  error?: string | null
  createdAt?: string | null
}

type Notice = { ok: boolean; text: string } | null

const STATUS: Record<string, { label: string; badge: string }> = {
  success: { label: 'وصل', badge: 'cp-badge--success' },
  pending: { label: 'في الانتظار', badge: 'cp-badge--warning' },
  failed: { label: 'فشل', badge: 'cp-badge--danger' },
  cancelled: { label: 'أُلغي', badge: '' },
}

const EVENT: Record<string, string> = {
  'breaking_news.created': 'خبر عاجل',
  'article.published': 'مقال جديد',
  'news_brief.created': 'موجز الأخبار',
}

const CONNECTION_ERROR = 'تعذّر الاتصال بالخادم. حاول مرة أخرى.'

/**
 * Signing key, test button and delivery log for one webhook. Buttons are
 * type="button": Payload's edit view already owns the surrounding form.
 */
export function WebhookPanel() {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null)

  const loadDeliveries = useCallback(async () => {
    if (!id) return
    const query = `where[webhook][equals]=${id}&sort=-createdAt&limit=20&depth=0`
    try {
      const response = await fetch(`${apiRoute}/webhook-deliveries?${query}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error()
      const result = (await response.json()) as { docs?: Delivery[] }
      setDeliveries(result.docs ?? [])
    } catch {
      setDeliveries([])
      setNotice({ ok: false, text: 'تعذّر تحميل سجل الإرسال.' })
    }
  }, [apiRoute, id])

  useEffect(() => {
    void loadDeliveries()
  }, [loadDeliveries])

  async function post(path: string): Promise<Record<string, unknown> | null> {
    setBusy(true)
    setNotice(null)
    try {
      const response = await fetch(`${apiRoute}/${path}`, {
        method: 'POST',
        credentials: 'include',
      })
      const result = (await response.json()) as Record<string, unknown>
      if (response.ok) return result
      setNotice({ ok: false, text: String(result.error || CONNECTION_ERROR) })
    } catch {
      setNotice({ ok: false, text: CONNECTION_ERROR })
    } finally {
      setBusy(false)
    }
    return null
  }

  async function toggleSecret() {
    if (secret) return setSecret('')
    const result = await post(`webhooks/${id}/reveal-secret`)
    if (result) setSecret(String(result.secret))
  }

  async function rotateSecret() {
    const question = 'سيتوقف المفتاح الحالي فورًا، وعليك وضع المفتاح الجديد في نظامك. هل تريد المتابعة؟'
    if (!window.confirm(question)) return
    const result = await post(`webhooks/${id}/rotate-secret`)
    if (!result) return
    setSecret(String(result.secret))
    setNotice({ ok: true, text: 'أُنشئ مفتاح جديد. انسخه إلى نظامك الآن.' })
  }

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(secret)
      setNotice({ ok: true, text: 'نُسخ المفتاح.' })
    } catch {
      setNotice({ ok: false, text: 'تعذّر النسخ. حدّد المفتاح وانسخه يدويًا.' })
    }
  }

  async function sendTest() {
    const result = await post(`webhooks/${id}/test`)
    if (!result) return
    setNotice(
      result.ok
        ? { ok: true, text: `وصلت رسالة التجربة، ورد نظامك بالرمز ${result.status}.` }
        : { ok: false, text: String(result.error) },
    )
  }

  async function resend(deliveryId: string | number) {
    if (!(await post(`webhook-deliveries/${deliveryId}/resend`))) return
    setNotice({ ok: true, text: 'سيُعاد الإرسال خلال ثوانٍ.' })
    void loadDeliveries()
  }

  if (!id) {
    return <p className="cp-webhook__hint">احفظ أولًا ليظهر مفتاح التوقيع وزر التجربة.</p>
  }

  return (
    <section className="cp-breaking cp-webhook">
      <div className="cp-breaking__head">
        <h2>تجربة الربط</h2>
        <p>يرسل خبرًا تجريبيًا إلى الرابط المحفوظ. احفظ أي تعديل على الرابط أولًا.</p>
      </div>
      <button
        type="button"
        className="cp-breaking__action cp-breaking__action--primary"
        disabled={busy}
        onClick={() => void sendTest()}
      >
        {busy ? 'انتظر…' : 'إرسال تجربة'}
      </button>

      <p
        className={`cp-webhook__notice${notice?.ok ? ' cp-webhook__notice--ok' : ''}`}
        role="status"
      >
        {notice?.text}
      </p>

      <div className="cp-breaking__head">
        <h2>مفتاح التوقيع السري</h2>
        <p>يتأكد به نظامك من أن الخبر وصل من موقعك فعلًا. لا تشاركه مع أحد.</p>
      </div>
      <code className="cp-webhook__secret" dir="ltr">
        {secret || '••••••••••••••••••••••••'}
      </code>
      <div className="cp-breaking__item-actions">
        <button
          type="button"
          className="cp-breaking__action"
          disabled={busy}
          onClick={() => void toggleSecret()}
        >
          {secret ? 'إخفاء' : 'إظهار'}
        </button>
        {secret ? (
          <button type="button" className="cp-breaking__action" onClick={() => void copySecret()}>
            نسخ
          </button>
        ) : null}
        <button
          type="button"
          className="cp-breaking__action cp-breaking__action--delete"
          disabled={busy}
          onClick={() => void rotateSecret()}
        >
          مفتاح جديد
        </button>
      </div>

      <div className="cp-breaking__existing">
        <div className="cp-breaking__existing-head">
          <h2>آخر عمليات الإرسال</h2>
          <button
            type="button"
            className="cp-breaking__action"
            onClick={() => void loadDeliveries()}
          >
            تحديث
          </button>
        </div>
        {deliveries === null ? <p className="cp-breaking__empty">جارٍ التحميل…</p> : null}
        {deliveries?.length === 0 ? (
          <p className="cp-breaking__empty">لم يُرسل أي خبر بعد.</p>
        ) : null}
        {deliveries && deliveries.length > 0 ? (
          <ul className="cp-breaking__list">
            {deliveries.map((delivery) => {
              const status = STATUS[delivery.status ?? ''] ?? STATUS.pending
              return (
                <li key={delivery.id} className="cp-breaking__item">
                  <div className="cp-breaking__item-copy">
                    <strong>{delivery.title}</strong>
                    <div className="cp-breaking__item-meta">
                      <span>{EVENT[delivery.event ?? '']}</span>
                      <span>{formatDateTime(delivery.createdAt, timeZone)}</span>
                      {(delivery.attempts ?? 0) > 1 ? (
                        <span>المحاولات: {delivery.attempts}</span>
                      ) : null}
                    </div>
                    {delivery.error ? (
                      <div className="cp-breaking__item-meta">{delivery.error}</div>
                    ) : null}
                  </div>
                  <div className="cp-breaking__item-actions cp-webhook__status">
                    <span className={`cp-badge ${status.badge}`}>{status.label}</span>
                    {delivery.status !== 'pending' ? (
                      <button
                        type="button"
                        className="cp-breaking__action"
                        disabled={busy}
                        onClick={() => void resend(delivery.id)}
                      >
                        إعادة الإرسال
                      </button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
