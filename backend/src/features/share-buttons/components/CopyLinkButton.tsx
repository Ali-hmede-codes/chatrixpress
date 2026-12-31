'use client'

import { useState } from 'react'

import { CheckIcon, CopyIcon } from '@/components/icons'

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

/** Copy-link share button with accessible Arabic status feedback (docs/06 4.3). */
export function CopyLinkButton({ url }: { url: string }) {
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)

  const onCopy = async () => {
    const ok = await copyText(url)
    setCopied(ok)
    setMessage(ok ? 'تم نسخ الرابط' : 'تعذّر نسخ الرابط. يمكنك نسخه يدويًا.')
  }

  return (
    <span className="copy-link">
      <button
        type="button"
        className="share-icon-btn"
        onClick={onCopy}
        aria-label={copied ? 'تم نسخ الرابط' : 'نسخ الرابط'}
        title={copied ? 'تم نسخ الرابط' : 'نسخ الرابط'}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
      <span role="status" aria-live="polite" className="share-copy-status">
        {message}
      </span>
    </span>
  )
}
