'use client'

import { useRef } from 'react'

import { useImageOnly } from './useImageOnly'

/** Under the file box of the photo form: refuses files that are not pictures. */
export function ImageOnlyNotice() {
  const notice = useRef<HTMLParagraphElement>(null)
  return (
    <p className="cp-cover__error" ref={notice} role="alert">
      {useImageOnly(notice)}
    </p>
  )
}
