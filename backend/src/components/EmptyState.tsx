import Link from 'next/link'
import type { ReactNode } from 'react'

/** Neutral Arabic empty state (no fake content, no placeholder articles). */
export function EmptyState({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <div className="surface-panel p-8 text-center flex flex-col items-center gap-3 my-6">
      <p className="text-lg font-bold">{title}</p>
      {description ? <p className="text-[var(--color-muted)] max-w-xl">{description}</p> : null}
      {children ? <div className="flex flex-wrap items-center justify-center gap-3 mt-2">{children}</div> : null}
    </div>
  )
}

/** Home / search links used by empty states when the search flag is on. */
export function EmptyStateLinks({ searchEnabled }: { searchEnabled?: boolean }) {
  return (
    <>
      <Link href="/" className="btn">
        الصفحة الرئيسية
      </Link>
      {searchEnabled ? (
        <Link href="/search" className="btn">
          البحث في الموقع
        </Link>
      ) : null}
    </>
  )
}
