'use client'

import { useFormFields } from '@payloadcms/ui'

import { arabicCharacters, measureText, textLimitMessage } from '@/lib/article-limits'

const EXCESS_PREVIEW = 80

/** Live count under an article box, with the error and the extra text when it is too long. */
export function TextLimit({ max, path }: { max: number; path: string }) {
  const value = useFormFields(([fields]) => fields?.[path]?.value)
  const { excess, length, over } = measureText(value, max)
  const extra = excess.trim()
  const chars = Array.from(extra)
  const shown = chars.length > EXCESS_PREVIEW ? `${chars.slice(0, EXCESS_PREVIEW).join('')}…` : extra

  return (
    <div className={over > 0 ? 'cp-limit cp-limit--over' : 'cp-limit'}>
      <span className="cp-limit__count">
        {length} من {arabicCharacters(max)}
      </span>
      <div className="cp-limit__error" aria-live="polite">
        {over > 0 ? (
          <>
            {textLimitMessage(over, max)}
            {shown ? (
              <span className="cp-limit__excess">
                الجزء الزائد: <mark dir="auto">{shown}</mark>
              </span>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}
