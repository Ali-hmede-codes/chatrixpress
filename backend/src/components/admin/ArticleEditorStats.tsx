'use client'

import { useFormFields } from '@payloadcms/ui'
import { useMemo } from 'react'

import {
  calculateReadingTime,
  countWords,
  formatReadingTime,
} from '@/features/reading-time/lib/readingTime'
import { lexicalToPlainText } from '@/lib/lexical'

/**
 * Live writing feedback for the article editor. A UI field only; it adds no
 * stored column and does not change the article payload.
 */
export function ArticleEditorStats() {
  const content = useFormFields(([fields]) => fields?.content?.value)
  const { characters, readingTime, words } = useMemo(() => {
    const plainText = lexicalToPlainText(content)
    const wordCount = countWords(plainText)
    return {
      characters: plainText.length,
      readingTime: wordCount > 0 ? calculateReadingTime(content) : 0,
      words: wordCount,
    }
  }, [content])

  return (
    <div className="cp-editor-stats" aria-label="إحصائيات النص">
      <span className="cp-editor-stats__title">إحصائيات النص</span>
      <span className="cp-editor-stats__item">
        <strong>{words}</strong> كلمة
      </span>
      <span className="cp-editor-stats__item">
        <strong>{characters}</strong> حرف
      </span>
      {words > 0 ? (
        <span className="cp-editor-stats__item cp-editor-stats__reading">
          {formatReadingTime(readingTime)}
        </span>
      ) : (
        <span className="cp-editor-stats__hint">ابدأ الكتابة لرؤية زمن القراءة</span>
      )}
    </div>
  )
}
