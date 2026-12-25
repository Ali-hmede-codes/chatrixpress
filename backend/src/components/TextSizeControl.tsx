'use client'

import { useEffect, useSyncExternalStore } from 'react'

import {
  parseReaderSize,
  READER_SIZE_DEFAULT,
  READER_SIZE_KEY,
  READER_SIZES,
  stepReaderSize,
} from '@/lib/reader-size'

const CHANGE_EVENT = 'reader-text-size-change'

// Keeps the buttons working for this visit when the browser blocks storage.
let fallbackSize = READER_SIZE_DEFAULT

function readSize(): number {
  try {
    return parseReaderSize(window.localStorage.getItem(READER_SIZE_KEY))
  } catch {
    return fallbackSize
  }
}

function saveSize(size: number) {
  fallbackSize = size
  try {
    if (size === READER_SIZE_DEFAULT) window.localStorage.removeItem(READER_SIZE_KEY)
    else window.localStorage.setItem(READER_SIZE_KEY, String(size))
  } catch {
    // Storage is blocked: the size still applies until the page is closed.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

/** أ+ / أ− buttons for the article text (docs/06 4.3). */
export function TextSizeControl() {
  const size = useSyncExternalStore(subscribe, readSize, () => READER_SIZE_DEFAULT)

  useEffect(() => {
    const root = document.documentElement
    if (size === READER_SIZE_DEFAULT) root.removeAttribute('data-reader-size')
    else root.setAttribute('data-reader-size', String(size))
  }, [size])

  const atMin = size === READER_SIZES[0]
  const atMax = size === READER_SIZES[READER_SIZES.length - 1]

  // aria-disabled keeps keyboard focus on the button when the last step is reached.
  return (
    <div className="text-size" role="group" aria-label="حجم النص">
      <button
        type="button"
        aria-label="تكبير النص"
        title="تكبير النص"
        aria-disabled={atMax || undefined}
        onClick={() => saveSize(stepReaderSize(size, 1))}
      >
        <span aria-hidden="true">أ+</span>
      </button>
      <button
        type="button"
        aria-label="تصغير النص"
        title="تصغير النص"
        aria-disabled={atMin || undefined}
        onClick={() => saveSize(stepReaderSize(size, -1))}
      >
        <span aria-hidden="true">أ−</span>
      </button>
      <span role="status" className="sr-only">
        {size === READER_SIZE_DEFAULT ? '' : `حجم النص ${size}%`}
      </span>
    </div>
  )
}
