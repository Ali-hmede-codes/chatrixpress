import type { Metadata } from 'next'
import Link from 'next/link'

import { getFeatureFlags } from '@/lib/flags.server'

export const metadata: Metadata = {
  title: 'الصفحة غير موجودة',
  robots: { index: false, follow: false },
}

/** Arabic 404 page (docs/06 4.9): proper 404 status via notFound(), no auto-redirect. */
export default async function NotFound() {
  const flags = await getFeatureFlags()
  return (
    <main id="main" tabIndex={-1} className="site-container pt-10 pb-16">
      <div className="surface-panel p-8 md:p-10 max-w-2xl mx-auto text-center flex flex-col items-center gap-4">
        <p className="text-5xl font-extrabold text-[var(--color-primary)]" aria-hidden="true">
          404
        </p>
        <h1 className="article-title">الصفحة غير موجودة</h1>
        <p className="text-[var(--color-muted)] leading-relaxed">
          عذرًا، الصفحة التي تبحث عنها غير متوفرة أو ربما نُقلت إلى رابط آخر. تحقق من العنوان أو
          عد إلى الصفحة الرئيسية.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          <Link href="/" className="btn btn-primary">
            الصفحة الرئيسية
          </Link>
          {flags.search ? (
            <Link href="/search" className="btn">
              البحث في الموقع
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  )
}
