import type { Metadata } from 'next'

import { AuthorCard } from '@/components/AuthorCard'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { listPublicAuthors } from '@/lib/authors'
import { authorsTrail } from '@/lib/breadcrumbs'
import { formatArticleCount } from '@/lib/format'
import { getFeatureFlags } from '@/lib/flags.server'
import { getSiteContext } from '@/lib/public'
import { getAuthorsIndexSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import { buildCollectionGraph, type ListingItem } from '@/lib/seo/schema'
import { absoluteUrl } from '@/lib/urls'

export const dynamic = 'force-dynamic'

function formatAuthorCount(count: number): string {
  const total = Math.max(0, Math.floor(count))
  if (total === 0) return 'لا كتّاب'
  if (total === 1) return 'كاتب واحد'
  if (total === 2) return 'كاتبان'
  if (total <= 10) return `${total} كتّاب`
  return `${total} كاتبًا`
}

export async function generateMetadata(): Promise<Metadata> {
  const [authors, ctx] = await Promise.all([listPublicAuthors(), getSiteContext()])
  const seo = getAuthorsIndexSeo(ctx.site, {
    hasAuthors: authors.length > 0,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  return buildMetadata(seo)
}

export default async function AuthorsIndexPage() {
  const [authors, flags, ctx] = await Promise.all([
    listPublicAuthors(),
    getFeatureFlags(),
    getSiteContext(),
  ])
  const trail = authorsTrail()
  const seo = getAuthorsIndexSeo(ctx.site, {
    hasAuthors: authors.length > 0,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const items: ListingItem[] = authors.map((author) => ({
    name: author.name,
    url: absoluteUrl(author.href, ctx.baseUrl),
  }))
  const totalPublished = authors.reduce((sum, author) => sum + author.publishedCount, 0)
  const graph = buildCollectionGraph(seo, ctx.site, ctx.baseUrl, {
    crumbs: trail.schema,
    items,
    searchEnabled: flags.search,
  })

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <Breadcrumbs items={trail.visible} />
        <header className="authors-header">
          <div className="authors-header-copy">
            <span className="authors-header-eyebrow">فريق التحرير</span>
            <h1>الكتّاب</h1>
            <p>
              تعرّف على فريق التحرير والكتّاب الذين يقدمون الأخبار والتحليلات والآراء في
              الموقع.
            </p>
            {authors.length > 0 ? (
              <p className="authors-header-meta">
                <span>{formatAuthorCount(authors.length)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatArticleCount(totalPublished)}</span>
              </p>
            ) : null}
          </div>
        </header>

        {authors.length > 0 ? (
          <div className="authors-grid">
            {authors.map((author) => (
              <AuthorCard key={String(author.id)} author={author} headingLevel="h2" />
            ))}
          </div>
        ) : (
          <EmptyState
            title="لا يوجد كتّاب منشورون بعد"
            description="ستظهر هنا ملفات الكتّاب بعد نشر أول مقال لكل منهم."
          >
            <EmptyStateLinks searchEnabled={flags.search} />
          </EmptyState>
        )}
      </main>
    </>
  )
}
