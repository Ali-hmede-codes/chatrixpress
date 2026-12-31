import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { ArticleCard } from '@/components/ArticleCard'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { CategorySectionNav } from '@/components/CategorySectionNav'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { LeadStory } from '@/components/LeadStory'
import { Pagination } from '@/components/Pagination'
import { categoryTrail } from '@/lib/breadcrumbs'
import { getCategoryAndDescendantIds, type CategoryNode } from '@/lib/categories'
import { buildCategorySectionNav } from '@/lib/category-section-nav'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  findCategoryBySlugPath,
  findPublishedArticles,
  getSiteContext,
  type AnyDoc,
} from '@/lib/public'
import { decodeRouteSegment, tryRedirect } from '@/lib/route-redirect'
import { getCategorySeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import {
  buildCollectionGraph,
  listingItemFromArticle,
  type ListingItem,
} from '@/lib/seo/schema'
import { categoryPagePath, categoryPath } from '@/lib/urls'

export const dynamic = 'force-dynamic'

const CATEGORY_PAGE_SIZE = 10
/** Below this, a lead story would leave a nearly empty grid under it. */
const LEAD_MIN_ARTICLES = 4
const STRICT_PAGE = /^[1-9]\d*$/

const NOT_FOUND_METADATA: Metadata = {
  title: 'الصفحة غير موجودة',
  robots: { index: false, follow: false },
}

type CategoryRouteParams = { path: string[] }

/** Split trailing `/page/{N}` pagination from the category slug path. */
function parseCategoryPath(segments: string[]): {
  catSegments: string[]
  pageRaw: string | null
} {
  if (segments.length >= 2 && segments[segments.length - 2] === 'page') {
    return {
      catSegments: segments.slice(0, -2),
      pageRaw: segments[segments.length - 1],
    }
  }
  return { catSegments: segments, pageRaw: null }
}

function requestedPathFor(segments: string[]): string {
  return `/category/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`
}

export async function generateMetadata({
  params,
}: {
  params: Promise<CategoryRouteParams>
}): Promise<Metadata> {
  const { path } = await params
  const segments = (Array.isArray(path) ? path : []).map(
    (segment) => decodeRouteSegment(segment) ?? segment,
  )
  const { catSegments, pageRaw } = parseCategoryPath(segments)
  if (catSegments.length === 0) return NOT_FOUND_METADATA
  if (pageRaw !== null && (pageRaw === '1' || !STRICT_PAGE.test(pageRaw))) {
    return NOT_FOUND_METADATA
  }
  const found = await findCategoryBySlugPath(catSegments)
  if (!found) return NOT_FOUND_METADATA
  const page = pageRaw === null ? 1 : Number(pageRaw)
  if (!Number.isSafeInteger(page) || page < 1) return NOT_FOUND_METADATA
  const ctx = await getSiteContext()
  const seo = getCategorySeo(found.category as never, ctx.site, {
    page,
    allCategories: found.all,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  return buildMetadata(seo)
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<CategoryRouteParams>
}) {
  const { path } = await params
  // Next 16 supplies dynamic params percent-encoded; decode once for path,
  // redirect lookup, and breadcrumb/tree helpers.
  const segments = (Array.isArray(path) ? path : []).map(
    (segment) => decodeRouteSegment(segment) ?? segment,
  )
  const requestedPath = requestedPathFor(segments)
  const { catSegments, pageRaw } = parseCategoryPath(segments)

  if (catSegments.length === 0) {
    await tryRedirect(requestedPath)
    notFound()
  }

  const found = await findCategoryBySlugPath(catSegments)
  if (!found) {
    await tryRedirect(requestedPath)
    notFound()
  }

  const category = found.category as AnyDoc & CategoryNode
  const all = found.all
  const basePath = categoryPath(category, all)

  let page = 1
  if (pageRaw !== null) {
    if (pageRaw === '1') permanentRedirect(basePath)
    if (!STRICT_PAGE.test(pageRaw)) notFound()
    page = Number(pageRaw)
    if (!Number.isSafeInteger(page) || page < 1) notFound()
  }

  const [flags, ctx] = await Promise.all([getFeatureFlags(), getSiteContext()])
  const descendantIds = getCategoryAndDescendantIds(category.id, all)
  const res = await findPublishedArticles({
    where: { category: { in: descendantIds } },
    limit: CATEGORY_PAGE_SIZE,
    page,
    sort: '-publishedAt',
    depth: 2,
  })

  if (page > 1 && page > res.totalPages) notFound()

  const title =
    typeof category.title === 'string' && category.title.trim()
      ? category.title.trim()
      : category.slug
  const description =
    typeof category.description === 'string' ? category.description.trim() : ''
  const trail = categoryTrail(category, all)
  const seo = getCategorySeo(category as never, ctx.site, {
    page,
    allCategories: all,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const items = res.docs
    .map((doc) => listingItemFromArticle(doc as never, ctx.baseUrl))
    .filter((item): item is ListingItem => item !== null)
  const graph = buildCollectionGraph(seo, ctx.site, ctx.baseUrl, {
    crumbs: trail.schema,
    items,
    searchEnabled: flags.search,
  })

  // Page 1 opens with its newest article as a lead story.
  const lead = page === 1 && res.docs.length >= LEAD_MIN_ARTICLES ? res.docs[0] : null
  const gridArticles = lead ? res.docs.slice(1) : res.docs

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <Breadcrumbs items={trail.visible} />
        <header className="category-header">
          <h1 dir="auto">{title}</h1>
          {description ? <p dir="auto">{description}</p> : null}
          <CategorySectionNav
            items={buildCategorySectionNav(category, all)}
            isFirstPage={page === 1}
          />
        </header>

        {res.docs.length > 0 ? (
          <>
            {lead ? (
              <div className="category-lead">
                <LeadStory article={lead} allCategories={all} priority />
              </div>
            ) : null}
            <div
              className={
                lead
                  ? 'card-grid category-grid'
                  : `card-grid article-grid article-grid-count-${Math.min(4, gridArticles.length)}`
              }
            >
              {gridArticles.map((article) => (
                <ArticleCard
                  key={String(article.id)}
                  article={article}
                  variant="grid"
                  allCategories={all}
                />
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            title="لا توجد مقالات منشورة في هذا التصنيف بعد"
            description="ستظهر المقالات هنا فور نشرها. يمكنك العودة إلى الصفحة الرئيسية أو البحث في الموقع."
          >
            <EmptyStateLinks searchEnabled={flags.search} />
          </EmptyState>
        )}

        <Pagination
          page={page}
          totalPages={res.totalPages}
          hrefFor={(n) => categoryPagePath(category, n, all)}
        />
      </main>
    </>
  )
}
