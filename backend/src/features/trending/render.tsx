import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { Breadcrumbs } from '@/components/Breadcrumbs'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { Pagination } from '@/components/Pagination'
import { TrendingIcon } from '@/components/icons'
import { getFeatureFlags } from '@/lib/flags.server'
import { getSiteContext } from '@/lib/public'
import { getTrendingSeo, TRENDING_HEADING, TRENDING_INTRO } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import {
  buildCollectionGraph,
  listingItemFromArticle,
  type ListingItem,
} from '@/lib/seo/schema'
import { absoluteUrl, trendingPath } from '@/lib/urls'
import { TrendingFeature, TrendingRow } from './components/TrendingList'
import { paginate, TRENDING_HOME_LIMIT, TRENDING_PAGE_SIZE } from './lib/trending'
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

  const [ctx, items] = await Promise.all([getSiteContext(), getTrendingItems()])
  const totalPages = Math.max(1, Math.ceil(items.length / TRENDING_PAGE_SIZE))
  if (page > 1 && page > totalPages) notFound()

  const pageItems = paginate(items, page, TRENDING_PAGE_SIZE)
  // Page 1 opens with the same block as the homepage section.
  const featured = page === 1 ? pageItems.slice(0, TRENDING_HOME_LIMIT) : []
  const rows = pageItems.slice(featured.length)
  const firstRowRank = (page - 1) * TRENDING_PAGE_SIZE + featured.length + 1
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
        <header className="trending-page-header">
          <span className="section-heading-icon" aria-hidden="true">
            <TrendingIcon />
          </span>
          <div>
            <h1 className="article-title">{TRENDING_HEADING}</h1>
            <p className="trending-page-intro">{TRENDING_INTRO}</p>
          </div>
        </header>

        {pageItems.length > 0 ? (
          <>
            {featured.length > 0 ? (
              <div className="trending-panel">
                <TrendingFeature items={featured} headingLevel="h2" priority />
              </div>
            ) : null}
            {rows.length > 0 ? (
              <ol className="trending-rows" start={firstRowRank}>
                {rows.map((article, index) => (
                  <TrendingRow
                    key={String(article.id)}
                    article={article}
                    rank={firstRowRank + index}
                    headingLevel="h2"
                    showExcerpt
                  />
                ))}
              </ol>
            ) : null}
          </>
        ) : (
          <EmptyState
            title="لا توجد موضوعات رائجة حالياً"
            description="ستظهر هنا أبرز الأخبار فور إضافتها."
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
