'use client'

import { useEffect, useState } from 'react'

import { CheckIcon, ShareIcon } from '@/components/icons'
import { copyText } from './CopyLinkButton'

/** One small button: the device's share sheet, or copying the link where there is none. */
export function ShareButton({
  url,
  title,
  tabIndex,
}: {
  url: string
  title: string
  tabIndex?: number
}) {
  const [status, setStatus] = useState<'copied' | 'failed' | null>(null)

  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(null), 2500)
    return () => clearTimeout(timer)
  }, [status])

  const onShare = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ url, title })
        return
      } catch (error) {
        // The reader closed the share sheet.
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    setStatus((await copyText(url)) ? 'copied' : 'failed')
  }

  return (
    <span className="share-one">
      <span role="status" className="share-one-status">
        {status === 'copied' ? 'تم نسخ الرابط' : status === 'failed' ? 'تعذّر نسخ الرابط' : ''}
      </span>
      <button
        type="button"
        className="share-one-btn"
        onClick={onShare}
        tabIndex={tabIndex}
        aria-label={`مشاركة: ${title}`}
        title="مشاركة"
      >
        {status === 'copied' ? <CheckIcon /> : <ShareIcon />}
      </button>
    </span>
  )
}
