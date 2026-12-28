'use client'

import { useEffect, useRef, useState } from 'react'

import { parseVideoUrl, VIDEO_ALLOWED_MIME_TYPES, VIDEO_MAX_UPLOAD_BYTES, VIDEO_MAX_UPLOAD_MB } from '@/lib/video'

export type Attachment = {
  type: 'image' | 'video'
  id: number | string
  url: string
}

export type BreakingNewsValues = {
  headline: string
  url: string
  breaking: boolean
  attachment: Attachment | null
}

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', ...VIDEO_ALLOWED_MIME_TYPES].join(',')

/** Upload with progress, which fetch cannot report. Throws an Arabic message. */
function uploadFile(
  apiRoute: string,
  file: File,
  headline: string,
  onProgress: (percent: number) => void,
): Promise<Attachment> {
  const type = file.type.startsWith('video/') ? 'video' : 'image'
  const form = new FormData()
  form.append(
    '_payload',
    // The headline describes the file, so the editor has nothing more to write.
    JSON.stringify(type === 'image' ? { alt: headline.slice(0, 200) } : { title: headline.slice(0, 160) }),
  )
  form.append('file', file)

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `${apiRoute}/${type === 'image' ? 'media' : 'videos'}?depth=0`)
    request.withCredentials = true
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onerror = () => reject(new Error('انقطع الاتصال أثناء رفع الملف. حاول مرة أخرى.'))
    request.onload = () => {
      let result: { doc?: { id?: number; url?: string }; errors?: Array<{ message?: string }> } = {}
      try {
        result = JSON.parse(request.responseText)
      } catch {
        // A proxy can answer with an HTML page; the status below is enough.
      }
      if (request.status < 300 && result.doc?.id) {
        resolve({ type, id: result.doc.id, url: result.doc.url ?? '' })
      } else if (request.status === 413) {
        reject(new Error('حجم الملف أكبر من المسموح على الخادم.'))
      } else {
        reject(new Error(result.errors?.[0]?.message || 'تعذّر رفع الملف. حاول مرة أخرى.'))
      }
    }
    request.send(form)
  })
}

export function AttachmentPreview({ type, url }: Pick<Attachment, 'type' | 'url'>) {
  return type === 'image' ? (
    <img className="cp-breaking__preview" src={url} alt="" />
  ) : (
    <video className="cp-breaking__preview" src={url} preload="metadata" muted playsInline />
  )
}

/** One headline: used to add a new one and to edit a saved one. */
export function BreakingNewsForm({
  apiRoute,
  initial,
  label,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  apiRoute: string
  initial?: BreakingNewsValues
  label: string
  submitLabel: string
  /** Resolves to an error message, or null when saved. */
  onSubmit: (values: BreakingNewsValues) => Promise<string | null>
  onCancel?: () => void
}) {
  const [headline, setHeadline] = useState(initial?.headline ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [breaking, setBreaking] = useState(initial?.breaking ?? true)
  const [attachment, setAttachment] = useState<Attachment | null>(initial?.attachment ?? null)
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const pickedUrl = picked?.url
  useEffect(() => () => {
    if (pickedUrl) URL.revokeObjectURL(pickedUrl)
  }, [pickedUrl])

  function pick(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = ''
    if (!file) return
    if (!/^(image|video)\//.test(file.type)) {
      setError('اختر ملف صورة أو فيديو.')
      return
    }
    if (file.type.startsWith('video/') && file.size > VIDEO_MAX_UPLOAD_BYTES) {
      setError(`حجم الفيديو أكبر من ${VIDEO_MAX_UPLOAD_MB} ميغابايت.`)
      return
    }
    setError('')
    setPicked({ file, url: URL.createObjectURL(file) })
  }

  async function submit() {
    if (busy) return
    const title = headline.trim()
    if (!title) {
      setError('اكتب نص الخبر أولًا.')
      return
    }
    setBusy(true)
    setError('')
    try {
      let saved = attachment
      if (picked) {
        setProgress(0)
        saved = await uploadFile(apiRoute, picked.file, title, setProgress)
        // Kept, so trying again after a failed save does not upload twice.
        setAttachment(saved)
        setPicked(null)
      }
      setProgress(null)
      const failure = await onSubmit({ headline: title, url: url.trim(), breaking, attachment: saved })
      // On success the page reloads; stay busy until it does.
      if (failure === null) return
      setError(failure)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'تعذّر رفع الملف. حاول مرة أخرى.')
    }
    setProgress(null)
    setBusy(false)
  }

  const submitOnEnter = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    void submit()
  }

  const preview: Pick<Attachment, 'type' | 'url'> | null = picked
    ? { type: picked.file.type.startsWith('video/') ? 'video' : 'image', url: picked.url }
    : attachment

  return (
    <div className="cp-breaking__form" role="group" aria-label={label}>
      <div className="cp-breaking__choice" role="group" aria-label="نوع الخبر">
        <button type="button" aria-pressed={breaking} disabled={busy} onClick={() => setBreaking(true)}>
          عاجل
        </button>
        <button type="button" aria-pressed={!breaking} disabled={busy} onClick={() => setBreaking(false)}>
          خبر عادي
        </button>
      </div>

      <label className="cp-breaking__field">
        <span>نص الخبر</span>
        <input
          type="text"
          value={headline}
          onChange={(event) => setHeadline(event.target.value)}
          placeholder={breaking ? 'اكتب الخبر، وتُضاف كلمة «عاجل» تلقائيًا' : 'اكتب الخبر'}
          maxLength={220}
          disabled={busy}
          autoComplete="off"
          onKeyDown={submitOnEnter}
        />
      </label>

      <div className="cp-breaking__attach">
        {preview ? <AttachmentPreview {...preview} /> : null}
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(event) => pick(event.target.files?.[0])}
        />
        <button
          type="button"
          className="cp-breaking__action"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          {preview ? 'تغيير الملف' : 'إضافة صورة أو فيديو (اختياري)'}
        </button>
        {preview ? (
          <button
            type="button"
            className="cp-breaking__action cp-breaking__action--delete"
            disabled={busy}
            onClick={() => {
              setPicked(null)
              setAttachment(null)
            }}
          >
            إزالة
          </button>
        ) : null}
      </div>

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
          onKeyDown={submitOnEnter}
        />
        <small>
          {!preview && parseVideoUrl(url)
            ? 'سيظهر هذا الرابط كفيديو يُشغَّل داخل الموقع.'
            : 'رابط يوتيوب أو فيميو يظهر كفيديو.'}
        </small>
      </label>

      {error ? (
        <p className="cp-breaking__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="cp-breaking__item-actions">
        <button
          type="button"
          className="cp-breaking__action cp-breaking__action--primary"
          disabled={busy}
          onClick={() => void submit()}
        >
          {progress !== null ? `جارٍ رفع الملف… ${progress}%` : busy ? 'جارٍ الحفظ…' : submitLabel}
        </button>
        {onCancel ? (
          <button type="button" className="cp-breaking__action" onClick={onCancel} disabled={busy}>
            إلغاء
          </button>
        ) : null}
      </div>
    </div>
  )
}
