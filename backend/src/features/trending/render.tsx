import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'

import { Breadcrumbs } from '@/components/Breadcrumbs'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { Pagination } from '@/components/Pagination'
import { TrendingBadge } from '@/components/TrendingBadge'
import { formatDate, toIsoString } from '@/lib/format'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  getSiteContext,
  relationDoc,
  type AnyDoc,
} from '@/lib/public'
import { getTrendingSeo, TRENDING_HEADING, TRENDING_INTRO } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import {
  buildCollectionGraph,
  listingItemFromArticle,
  type ListingItem,
} from '@/lib/seo/schema'
import { absoluteUrl, articlePath, trendingPath } from '@/lib/urls'
import {
  isTrendingActive,
  paginate,
  TRENDING_PAGE_SIZE,
} from './lib/trending'
import { getTrendingItems } from './lib/server'

const STRICT_PAGE = /^[1-9]\d*$/

const NOT_FOUND_METADATA: Metadata = {
  title: 'الصفحة غير موجودة',
  robots: { index: false, follow: false },
}

function parsePageParam(rawPage: string | undefined): number | 'page1' | null {
  if (rawPage === undefined) return 1
  if (rawPage === '1') return 'page1'
  if (!STRICT_PAGE.test(rawPage)) return null
  const page = Number(rawPage)
  if (!Number.isSafeInteger(page) || page < 1) return null
  return page
}

export async function buildTrendingMetadata(rawPage?: string): Promise<Metadata> {
  const flags = await getFeatureFlags()
  if (!flags.trending || !flags.trendingPage) return NOT_FOUND_METADATA
  const parsedPage = parsePageParam(rawPage)
  if (parsedPage === null || parsedPage === 'page1') return NOT_FOUND_METADATA
  const [ctx, items] = await Promise.all([getSiteContext(), getTrendingItems()])
  const seo = getTrendingSeo(ctx.site, {
    page: parsedPage,
    hasItems: items.length > 0,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  return buildMetadata(seo)
}

export async function TrendingPage({ rawPage }: { rawPage?: string }) {
  const flags = await getFeatureFlags()
  if (!flags.trending || !flags.trendingPage) notFound()

  const parsedPage = parsePageParam(rawPage)
  if (parsedPage === null) notFound()
  if (parsedPage === 'page1') permanentRedirect(trendingPath())
  const page = parsedPage

  const now = new Date()
  const [ctx, items] = await Promise.all([getSiteContext(), getTrendingItems(now)])
  const totalPages = Math.max(1, Math.ceil(items.length / TRENDING_PAGE_SIZE))
  if (page > 1 && page > totalPages) notFound()

  const pageItems = paginate(items, page, TRENDING_PAGE_SIZE)
  const seo = getTrendingSeo(ctx.site, {
    page,
    hasItems: items.length > 0,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })

  const canonicalPath = trendingPath(page)
  const crumbs = [
    { name: 'الرئيسية', url: absoluteUrl('/', ctx.baseUrl) },
    { name: TRENDING_HEADING, url: absoluteUrl(canonicalPath, ctx.baseUrl) },
  ]
  const visibleCrumbs = [
    { label: 'الرئيسية', href: '/' },
    { label: TRENDING_HEADING },
  ]
  const listingItems = pageItems
    .map((article) => listingItemFromArticle(article as never, ctx.baseUrl))
    .filter((item): item is ListingItem => item !== null)
  const graph = buildCollectionGraph(seo, ctx.site, ctx.baseUrl, {
    crumbs,
    items: listingItems,
    searchEnabled: flags.search,
  })

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <Breadcrumbs items={visibleCrumbs} />
        <h1 className="article-title">{TRENDING_HEADING}</h1>
        <p className="article-excerpt mt-3">{TRENDING_INTRO}</p>

        {pageItems.length > 0 ? (
          <ol className="ranked-list mt-6">
            {pageItems.map((article, index) => {
              const href = articlePath(article as never)
              const excerpt =
                typeof article.excerpt === 'string' ? article.excerpt.trim() : ''
              const publishedIso = toIsoString(article.publishedAt)
              const active = isTrendingActive(article as never, now)
              const position = (page - 1) * TRENDING_PAGE_SIZE + index + 1
              const categoryDoc = relationDoc(article.category)
              const categoryTitle =
                categoryDoc && typeof categoryDoc.title === 'string'
                  ? categoryDoc.title.trim()
                  : ''
              return (
                <li key={String(article.id)}>
                  <span className="rank-number" aria-hidden="true">
                    {position}
                  </span>
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <h2 className="text-lg md:text-xl font-bold leading-snug">
                      <Link
                        href={href}
                        dir="auto"
                        className="no-underline hover:text-[var(--color-primary)]"
                      >
                        {article.title}
                      </Link>
                    </h2>
                    {excerpt ? (
                      <p className="text-sm text-[var(--color-muted)] leading-relaxed" dir="auto">
                        {excerpt}
                      </p>
                    ) : null}
                    <div className="meta-row">
                      {active ? <TrendingBadge /> : null}
                      {categoryTitle ? <span>{categoryTitle}</span> : null}
                      {publishedIso ? (
                        <time dateTime={publishedIso}>{formatDate(publishedIso)}</time>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <EmptyState
            title="لا توجد موضوعات رائجة حالياً"
            description="يختار المحررون الموضوعات البارزة يدوياً؛ ستظهر هنا فور إضافتها."
          >
            <EmptyStateLinks searchEnabled={flags.search} />
          </EmptyState>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          hrefFor={(n) => trendingPath(n)}
        />
      </main>
    </>
  )
}
