import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { ArticleCard } from '@/components/ArticleCard'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { Pagination } from '@/components/Pagination'
import { formatResultRange } from '@/lib/format'
import { getFeatureFlags } from '@/lib/flags.server'
import { getSiteContext } from '@/lib/public'
import { getSearchSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import { searchPath } from '@/lib/urls'
import { runArticleSearch } from '@/features/search/lib/query'
import {
  parseSearchPage,
  parseSearchQuery,
  SEARCH_PAGE_SIZE,
} from '@/features/search/lib/search'

export const dynamic = 'force-dynamic'

type SearchRouteParams = Record<string, string | string[] | undefined>

export async function generateMetadata(): Promise<Metadata> {
  const flags = await getFeatureFlags()
  if (!flags.search) {
    return {
      title: 'الصفحة غير موجودة',
      robots: { index: false, follow: false },
    }
  }
  const ctx = await getSiteContext()
  return buildMetadata(getSearchSeo(ctx.site))
}

/** Arabic-first site search `/search?q=...&page=N` (docs/06 4.7, docs/08). */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<SearchRouteParams>
}) {
  const flags = await getFeatureFlags()
  if (!flags.search) notFound()

  const sp = await searchParams
  const parsed = parseSearchQuery(sp.q)
  const requestedPage = parseSearchPage(sp.page)

  const ctx = await getSiteContext()

  const hasQuery = parsed.raw.length > 0
  const outcome = hasQuery
    ? await runArticleSearch(parsed.tokens, requestedPage)
    : ({ ok: true, articles: [], totalDocs: 0, totalPages: 0, page: 1 } as const)

  if (hasQuery && outcome.ok) {
    const maxPage = Math.max(1, outcome.totalPages)
    if (requestedPage > 1 && requestedPage > maxPage) {
      redirect(searchPath(parsed.raw))
    }
  }

  const page = outcome.ok ? Math.max(1, outcome.page) : 1
  const totalDocs = outcome.ok ? outcome.totalDocs : 0
  const totalPages = outcome.ok ? Math.max(1, outcome.totalPages) : 1
  const articles = outcome.ok ? outcome.articles : []

  return (
    <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
      <div className="max-w-3xl mx-auto flex flex-col gap-5">
        <h1 className="article-title">البحث في الموقع</h1>

        <form action="/search" method="get" role="search" className="search-form">
          <div className="field">
            <label htmlFor="search-q" className="field-label">
              ابحث في الموقع
            </label>
            <input
              id="search-q"
              name="q"
              type="search"
              className="input"
              dir="auto"
              defaultValue={parsed.raw}
              maxLength={100}
              placeholder="اكتب كلمة أو عبارة للبحث"
              autoComplete="off"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            بحث
          </button>
        </form>

        {!hasQuery ? (
          <p className="surface-panel p-6 text-[var(--color-muted)]">
            اكتب كلمة للبحث في المقالات.
          </p>
        ) : !outcome.ok ? (
          <div className="form-status form-status-error" role="alert">
            <p className="font-bold">تعذّر إجراء البحث حالياً.</p>
            <p className="text-sm mt-1">حدث خطأ غير متوقع أثناء البحث. حاول مرة أخرى بعد قليل.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold" dir="auto">
                نتائج البحث عن «{parsed.raw}»
              </p>
              <p className="text-sm text-[var(--color-muted)]" role="status">
                {formatResultRange(page, SEARCH_PAGE_SIZE, totalDocs)}
              </p>
            </div>

            {articles.length > 0 ? (
              <div className="flex flex-col border-t border-[var(--color-border)]">
                {articles.map((article) => (
                  <ArticleCard
                    key={String(article.id)}
                    article={article}
                    variant="compact"
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="لا توجد نتائج مطابقة"
                description="لا توجد نتائج مطابقة. جرّب كلمات أقل أو صيغة مختلفة."
              >
                <EmptyStateLinks searchEnabled />
              </EmptyState>
            )}

            <Pagination
              page={page}
              totalPages={totalPages}
              hrefFor={(n) => searchPath(parsed.raw, n)}
            />
          </>
        )}
      </div>
    </main>
  )
}
