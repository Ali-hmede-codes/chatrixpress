'use client'

import { useEffect, useState } from 'react'

import { CheckIcon, LinkIcon } from '@/components/icons'
import { copyText } from './CopyLinkButton'

/** Small button after a heading in the story: copies a link to that heading. */
export function HeadingLinkButton({ url, id }: { url: string; id: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <button
      type="button"
      className="heading-link"
      onClick={async () => setCopied(await copyText(`${url}#${encodeURIComponent(id)}`))}
      aria-label={copied ? 'تم نسخ الرابط' : 'نسخ رابط هذه الفقرة'}
      title={copied ? 'تم نسخ الرابط' : 'نسخ رابط هذه الفقرة'}
    >
      {copied ? <CheckIcon /> : <LinkIcon />}
    </button>
  )
}
