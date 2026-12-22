import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { ArticleCard } from '@/components/ArticleCard'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { Pagination } from '@/components/Pagination'
import { leafTrail } from '@/lib/breadcrumbs'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  findPublishedArticles,
  findTagHubBySlug,
  getSiteContext,
  type AnyDoc,
} from '@/lib/public'
import { tryRedirect } from '@/lib/route-redirect'
import { getTagSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import {
  buildCollectionGraph,
  listingItemFromArticle,
  type ListingItem,
} from '@/lib/seo/schema'
import { tagPagePath, tagPath } from '@/lib/urls'
import { isTagPageIndexable, parseTagSlugParam } from '../tags/lib/urls'

export const TAG_PAGE_SIZE = 10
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

export async function buildTagHubMetadata(
  rawSlug: string | string[] | undefined,
  rawPage?: string,
): Promise<Metadata> {
  const slug = parseTagSlugParam(rawSlug)
  if (!slug) return NOT_FOUND_METADATA
  const flags = await getFeatureFlags()
  if (!flags.tags || !flags.tagPages) return NOT_FOUND_METADATA
  const parsedPage = parsePageParam(rawPage)
  if (parsedPage === null || parsedPage === 'page1') return NOT_FOUND_METADATA
  const lookup = await findTagHubBySlug(slug)
  if (!lookup) return NOT_FOUND_METADATA
  const ctx = await getSiteContext()
  const indexable = isTagPageIndexable(lookup.tag as unknown as { description?: string | null }, lookup.publishedCount)
  const seo = getTagSeo(
    {
      title: typeof lookup.tag.title === 'string' ? lookup.tag.title : '',
      slug,
      description:
        typeof lookup.tag.description === 'string' ? lookup.tag.description : null,
    },
    ctx.site,
    { page: parsedPage, indexable, baseUrl: ctx.baseUrl, ogLocale: ctx.ogLocale },
  )
  return buildMetadata(seo)
}

export async function TagHubPage({
  rawSlug,
  rawPage,
  lookupPath,
}: {
  rawSlug: string | string[] | undefined
  rawPage?: string
  lookupPath: string
}) {
  const flags = await getFeatureFlags()
  if (!flags.tags || !flags.tagPages) notFound()

  const slug = parseTagSlugParam(rawSlug)
  if (!slug) notFound()

  const lookup = await findTagHubBySlug(slug)
  if (!lookup) {
    // Unknown tag slug: redirect rows are checked before 404.
    await tryRedirect(lookupPath)
    notFound()
  }

  const parsedPage = parsePageParam(rawPage)
  if (parsedPage === null) notFound()
  if (parsedPage === 'page1') permanentRedirect(tagPath(slug))
  const page = parsedPage

  const res = await findPublishedArticles({
    where: { tags: { in: [lookup.tag.id] } },
    limit: TAG_PAGE_SIZE,
    page,
    sort: '-publishedAt',
    depth: 2,
  })
  if (page > 1 && page > res.totalPages) notFound()

  const [ctx] = await Promise.all([getSiteContext()])
  const tagTitle =
    typeof lookup.tag.title === 'string' && lookup.tag.title.trim()
      ? lookup.tag.title.trim()
      : slug
  const description =
    typeof lookup.tag.description === 'string' ? lookup.tag.description.trim() : ''
  const indexable = isTagPageIndexable(lookup.tag as unknown as { description?: string | null }, lookup.publishedCount)
  const seo = getTagSeo(
    {
      title: lookup.tag.title as string | undefined,
      slug,
      description: (lookup.tag.description as string | null | undefined) ?? null,
    },
    ctx.site,
    { page, indexable, baseUrl: ctx.baseUrl, ogLocale: ctx.ogLocale },
  )
  const canonicalPath = tagPagePath(slug, page)
  const trail = leafTrail(`# ${tagTitle}`, canonicalPath)
  // Visible last crumb is the tag label (never linked to itself).
  const visibleCrumbs = trail.visible.map((item, index) =>
    index === trail.visible.length - 1 ? { label: item.label } : item,
  )
  const items = res.docs
    .map((doc) => listingItemFromArticle(doc as never, ctx.baseUrl))
    .filter((item): item is ListingItem => item !== null)
  const graph = buildCollectionGraph(seo, ctx.site, ctx.baseUrl, {
    crumbs: trail.schema,
    items,
    searchEnabled: flags.search,
  })

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <Breadcrumbs items={visibleCrumbs} />
        <h1 className="article-title" dir="auto">
          <span className="sr-only">وسم: </span>
          <span aria-hidden="true"># </span>
          <span>{tagTitle}</span>
        </h1>
        {description ? (
          <p className="article-excerpt mt-3" dir="auto">
            {description}
          </p>
        ) : null}

        {res.docs.length > 0 ? (
          <div
            className={`card-grid article-grid article-grid-count-${Math.min(4, res.docs.length)} mt-6`}
          >
            {res.docs.map((article: AnyDoc) => (
              <ArticleCard
                key={String(article.id)}
                article={article}
                variant="grid"
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="لا توجد مقالات منشورة بهذا الوسم بعد"
            description="ستظهر المقالات المرتبطة بهذا الوسم هنا فور نشرها."
          >
            <EmptyStateLinks searchEnabled={flags.search} />
          </EmptyState>
        )}

        <Pagination
          page={page}
          totalPages={res.totalPages}
          hrefFor={(n) => tagPagePath(slug, n)}
        />
      </main>
    </>
  )
}
