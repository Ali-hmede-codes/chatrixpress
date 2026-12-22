import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'

import { ArticleCard } from '@/components/ArticleCard'
import { AuthorAvatar } from '@/components/AuthorAvatar'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { JsonLd } from '@/components/JsonLd'
import { Pagination } from '@/components/Pagination'
import { SectionHeader } from '@/components/SectionHeader'
import { ArrowLeftIcon } from '@/components/icons'
import { findPublicAuthorById } from '@/lib/authors'
import { authorTrail } from '@/lib/breadcrumbs'
import { getFeatureFlags } from '@/lib/flags.server'
import { formatArticleCount } from '@/lib/format'
import {
  findPublishedArticles,
  getAllCategories,
  getSiteContext,
} from '@/lib/public'
import { decodeRouteSegment, tryRedirect } from '@/lib/route-redirect'
import { getAuthorSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import {
  buildAuthorGraph,
  listingItemFromArticle,
  type ListingItem,
} from '@/lib/seo/schema'
import {
  AUTHORS_INDEX_PATH,
  authorPagePath,
  authorSlug,
} from '@/lib/urls'

export const dynamic = 'force-dynamic'

const AUTHOR_PAGE_SIZE = 12
const STRICT_PAGE = /^[1-9]\d*$/

const NOT_FOUND_METADATA: Metadata = {
  title: 'الصفحة غير موجودة',
  robots: { index: false, follow: false },
}

type AuthorRouteParams = { id: string; slug?: string[] }

function normalizeAuthorId(raw: string): string | null {
  const match = /^0*([1-9]\d*)$/.exec(raw)
  return match ? match[1] : null
}

/** Split trailing `/page/{N}` from the optional author slug. */
function parseAuthorTail(segments: string[]): {
  slugSegments: string[]
  pageRaw: string | null
} {
  if (segments.length >= 2 && segments[segments.length - 2] === 'page') {
    return {
      slugSegments: segments.slice(0, -2),
      pageRaw: segments[segments.length - 1],
    }
  }
  return { slugSegments: segments, pageRaw: null }
}

function decodeSegments(slug?: string[]): string[] {
  return (Array.isArray(slug) ? slug : []).map(
    (segment) => decodeRouteSegment(segment) ?? segment,
  )
}

/** Encoded requested path built from decoded route params. */
function requestedAuthorPath(id: string, segments: string[]): string {
  const all = [id, ...segments]
  return `/author/${all.map((segment) => encodeURIComponent(segment)).join('/')}`
}

function requestedPage(pageRaw: string | null): number | null {
  if (pageRaw === null || pageRaw === '1') return 1
  if (!STRICT_PAGE.test(pageRaw)) return null
  const page = Number(pageRaw)
  return Number.isSafeInteger(page) && page > 0 ? page : null
}

export async function generateMetadata({
  params,
}: {
  params: Promise<AuthorRouteParams>
}): Promise<Metadata> {
  const { id, slug } = await params
  const authorId = normalizeAuthorId(id)
  if (!authorId) return NOT_FOUND_METADATA
  const { pageRaw } = parseAuthorTail(decodeSegments(slug))
  const page = requestedPage(pageRaw)
  if (page === null) return NOT_FOUND_METADATA
  const [author, ctx] = await Promise.all([
    findPublicAuthorById(authorId),
    getSiteContext(),
  ])
  if (!author) return NOT_FOUND_METADATA
  const seo = getAuthorSeo(author, ctx.site, {
    page,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  return buildMetadata(seo)
}

export default async function AuthorPage({
  params,
}: {
  params: Promise<AuthorRouteParams>
}) {
  const { id, slug } = await params
  const segments = decodeSegments(slug)
  const requestedPath = requestedAuthorPath(id, segments)
  const authorId = normalizeAuthorId(id)
  if (!authorId) {
    await tryRedirect(requestedPath)
    notFound()
  }
  const { pageRaw } = parseAuthorTail(segments)
  const page = requestedPage(pageRaw)
  if (page === null) {
    await tryRedirect(requestedPath)
    notFound()
  }

  const author = await findPublicAuthorById(authorId)
  if (!author) {
    await tryRedirect(requestedPath)
    notFound()
  }

  const canonical = authorPagePath(author, page)
  if (requestedPath !== canonical) {
    permanentRedirect(canonical)
  }

  const [flags, ctx, allCategories] = await Promise.all([
    getFeatureFlags(),
    getSiteContext(),
    getAllCategories(),
  ])
  const res = await findPublishedArticles({
    where: { author: { equals: author.id } },
    limit: AUTHOR_PAGE_SIZE,
    page,
    sort: '-publishedAt',
    depth: 2,
  })
  if (page > 1 && page > res.totalPages) notFound()

  const trail = authorTrail(author.name, author.href)
  const seo = getAuthorSeo(author, ctx.site, {
    page,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const items = res.docs
    .map((doc) => listingItemFromArticle(doc as never, ctx.baseUrl))
    .filter((item): item is ListingItem => item !== null)
  const graph = buildAuthorGraph(seo, ctx.site, ctx.baseUrl, {
    crumbs: trail.schema,
    items,
    person: {
      name: author.name,
      imageUrl: seo.image?.url ?? null,
      jobTitle: author.jobTitle,
      description: author.bio,
    },
    searchEnabled: flags.search,
  })

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <Breadcrumbs items={trail.visible} />

        <header className="author-profile">
          <AuthorAvatar author={author} size="xl" />
          <div className="author-profile-info">
            <span className="author-profile-eyebrow">ملف الكاتب</span>
            <h1 className="author-profile-name" dir="auto">
              {author.name}
            </h1>
            {author.jobTitle ? (
              <p className="author-profile-role" dir="auto">
                {author.jobTitle}
              </p>
            ) : null}
            {author.bio ? (
              <p className="author-profile-bio" dir="auto">
                {author.bio}
              </p>
            ) : null}
            <div className="author-profile-meta">
              <span className="author-profile-count">
                {formatArticleCount(author.publishedCount)}
              </span>
              <span className="author-profile-separator" aria-hidden="true">
                ·
              </span>
              <span className="author-profile-badge">فريق التحرير</span>
            </div>
          </div>
        </header>

        <section className="section-block" aria-labelledby="author-works-heading">
          <SectionHeader
            id="author-works-heading"
            title="مقالات الكاتب"
          />
          {res.docs.length > 0 ? (
            <div
              className={`card-grid article-grid article-grid-count-${Math.min(4, res.docs.length)}`}
            >
              {res.docs.map((article) => (
                <ArticleCard
                  key={String(article.id)}
                  article={article}
                  variant="grid"
                  allCategories={allCategories}
                  showAuthor={false}
                />
              ))}
            </div>
          ) : null}
          <Pagination
            page={page}
            totalPages={res.totalPages}
            hrefFor={(n) => authorPagePath(author, n)}
          />
        </section>

        <div className="mt-6">
          <Link href={AUTHORS_INDEX_PATH} className="author-profile-more">
            <span>كل الكتّاب</span>
            <ArrowLeftIcon className="author-profile-more-icon" />
          </Link>
        </div>
      </main>
    </>
  )
}
