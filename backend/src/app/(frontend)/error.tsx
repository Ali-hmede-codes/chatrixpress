'use client'

import Link from 'next/link'
import { useEffect } from 'react'

/** Client error boundary (docs/06 4.10): Arabic apology + retry, never shows stack traces. */
export default function FrontendError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[frontend] Unhandled rendering error.', error?.digest ?? error?.message ?? '')
  }, [error])

  return (
    <main id="main" tabIndex={-1} className="site-container pt-10 pb-16">
      <div
        role="alert"
        className="surface-panel p-8 md:p-10 max-w-2xl mx-auto text-center flex flex-col items-center gap-4"
      >
        <h1 className="article-title">حدث خطأ غير متوقع</h1>
        <p className="text-[var(--color-muted)] leading-relaxed">
          نعتذر عن هذا الخلل. يمكنك إعادة المحاولة الآن، وإن استمرت المشكلة فحاول مرة أخرى بعد
          قليل.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            إعادة المحاولة
          </button>
          <Link href="/" className="btn">
            الصفحة الرئيسية
          </Link>
        </div>
      </div>
    </main>
  )
}
