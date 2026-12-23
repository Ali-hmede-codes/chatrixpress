'use client'

import { useConfig } from '@payloadcms/ui'
import { type FormEvent, useState } from 'react'

type QuickAddResponse = { error?: unknown }

/**
 * The normal breaking-news array needs the global Save button. This compact
 * form posts one headline immediately (admin-only endpoint), so publishing a
 * breaking line is a single action. The saved list is reloaded afterwards.
 */
export function BreakingNewsQuickAdd() {
  const { config } = useConfig()
  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')
  const [headline, setHeadline] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanHeadline = headline.trim()
    if (!cleanHeadline) {
      setError('اكتب نص الخبر العاجل أولًا.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const response = await fetch(`${apiRoute}/breaking-news/quick-add`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headline: cleanHeadline,
          url: url.trim() || undefined,
        }),
      })
      const result = (await response.json().catch(() => null)) as QuickAddResponse | null
      if (!response.ok) {
        setError(
          typeof result?.error === 'string'
            ? result.error
            : 'تعذّر حفظ الخبر العاجل الآن. حاول مرة أخرى.',
        )
        setBusy(false)
        return
      }
      window.location.reload()
    } catch {
      setError('تعذّر الاتصال بالخادم. حاول مرة أخرى.')
      setBusy(false)
    }
  }

  return (
    <section className="cp-breaking-quick-add" aria-labelledby="cp-breaking-quick-add-title">
      <div className="cp-breaking-quick-add__head">
        <h2 id="cp-breaking-quick-add-title">إضافة خبر عاجل فورًا</h2>
        <p>
          يُضاف إلى أعلى القائمة مباشرةً بدون زر الحفظ، ويختفي تلقائيًا بعد 24 ساعة.
        </p>
      </div>
      <form className="cp-breaking-quick-add__form" onSubmit={handleSubmit}>
        <label className="cp-breaking-quick-add__field">
          <span>نص الخبر</span>
          <input
            type="text"
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            placeholder="عاجل: ..."
            maxLength={220}
            required
            disabled={busy}
            autoComplete="off"
          />
        </label>
        <label className="cp-breaking-quick-add__field">
          <span>الرابط (اختياري)</span>
          <input
            type="text"
            className="cp-breaking-quick-add__url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="/article/... or https://..."
            maxLength={500}
            disabled={busy}
            autoComplete="off"
            dir="ltr"
          />
        </label>
        <button
          type="submit"
          className="cp-breaking-quick-add__submit"
          disabled={busy}
        >
          {busy ? 'جارٍ الإضافة…' : 'إضافة فورًا'}
        </button>
      </form>
      {error ? (
        <p className="cp-breaking-quick-add__error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
