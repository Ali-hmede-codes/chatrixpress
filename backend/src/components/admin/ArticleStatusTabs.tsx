'use client'

import { useListQuery } from '@payloadcms/ui'
import Link from 'next/link'

import { articleListHref, type ArticleStatus } from './article-links'

const TABS: Array<{ status: ArticleStatus | null; label: string }> = [
  { status: null, label: 'الكل' },
  { status: 'published', label: 'منشورة' },
  { status: 'draft', label: 'مسودات' },
]

/**
 * One-tap status filter above the articles table. It only writes Payload's
 * normal `where` query, so the built-in filters and search keep working.
 */
export function ArticleStatusTabs() {
  const { query } = useListQuery()
  const where = JSON.stringify(query?.where ?? {})
  const search = typeof query?.search === 'string' ? query.search : ''
  const active =
    TABS.find((tab) => tab.status && where.includes(`"_status":{"equals":"${tab.status}"}`))
      ?.status ?? null

  return (
    <nav className="cp-segmented cp-status-tabs" aria-label="تصفية المقالات حسب الحالة">
      {TABS.map((tab) => (
        <Link
          key={tab.label}
          href={articleListHref(tab.status, search)}
          aria-current={active === tab.status ? 'true' : undefined}
          prefetch={false}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
