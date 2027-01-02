'use client'

import { type RefObject, useEffect, useState } from 'react'

import { isAllowedImageType } from '@/lib/media-types'

const NOT_A_PHOTO = 'هذا الملف ليس صورة مقبولة. ارفع صورة JPG أو PNG أو WebP أو AVIF فقط.'

function filesOf(event: Event): File[] {
  if (event instanceof DragEvent) return Array.from(event.dataTransfer?.files ?? [])
  if (event instanceof ClipboardEvent) return Array.from(event.clipboardData?.files ?? [])
  const input = event.target
  return input instanceof HTMLInputElement && input.type === 'file' ? Array.from(input.files ?? []) : []
}

/**
 * Payload's upload boxes take any dropped or pasted file, even a video, and the
 * server refuses it only on save. This stops it at once and returns the message.
 * It watches the form around `ref`, or only `ref` itself with `self`.
 */
export function useImageOnly(ref: RefObject<HTMLElement | null>, self = false): string {
  const [message, setMessage] = useState('')

  useEffect(() => {
    const area = self ? ref.current : ref.current?.closest('form')
    if (!area) return
    const check = (event: Event) => {
      const files = filesOf(event)
      if (files.length === 0) return
      const refused = files.some((file) => !isAllowedImageType(file.type))
      setMessage(refused ? NOT_A_PHOTO : '')
      if (!refused) return
      event.preventDefault()
      event.stopPropagation()
      if (event.type === 'change') (event.target as HTMLInputElement).value = ''
      // The box never sees this drop, so let it clear its «dragging» look.
      if (event.type === 'drop') {
        event.target?.dispatchEvent(new DragEvent('dragleave', { bubbles: true }))
      }
    }
    // Capture: runs before the box's own listeners.
    const events = ['drop', 'paste', 'change']
    events.forEach((name) => area.addEventListener(name, check, true))
    return () => events.forEach((name) => area.removeEventListener(name, check, true))
  }, [ref, self])

  return message
}
