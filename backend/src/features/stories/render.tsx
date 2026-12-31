import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { Breadcrumbs } from '@/components/Breadcrumbs'
import { EmptyState, EmptyStateLinks } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { Pagination } from '@/components/Pagination'
import { getFeatureFlags } from '@/lib/flags.server'
import { getSiteContext } from '@/lib/public'
import { getStoriesSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import { buildCollectionGraph } from '@/lib/seo/schema'
import { absoluteUrl, storiesPath } from '@/lib/urls'
import { StoryList } from './components/StoryList'
import { getStoriesPage } from './lib/server'
import { STORIES_INTRO, STORIES_TITLE } from './lib/story'

/** Page number from the address, or null for anything that is not one. */
function parsePage(rawPage: string | undefined): number | null {
  if (rawPage === undefined) return 1
  const page = /^[1-9]\d{0,5}$/.test(rawPage) ? Number(rawPage) : null
  return page
}

async function loadStories(rawPage: string | undefined) {
  const [flags, ctx] = await Promise.all([getFeatureFlags(), getSiteContext()])
  const page = parsePage(rawPage)
  if (!flags.stories || page === null) return null
  const { stories, totalPages } = await getStoriesPage(page)
  if (page > 1 && page > totalPages) return null
  const seo = getStoriesSeo(ctx.site, {
    page,
    title: STORIES_TITLE,
    description: STORIES_INTRO,
    hasItems: stories.length > 0,
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  return { flags, ctx, page, stories, totalPages, seo }
}

export async function buildStoriesMetadata(rawPage?: string): Promise<Metadata> {
  const data = await loadStories(rawPage)
  return data
    ? buildMetadata(data.seo)
    : { title: 'الصفحة غير موجودة', robots: { index: false, follow: false } }
}

/** Every story shown on the site, newest first. */
export async function StoriesPage({ rawPage }: { rawPage?: string }) {
  if (rawPage === '1') permanentRedirect(storiesPath())
  const data = await loadStories(rawPage)
  if (!data) notFound()
  const { flags, ctx, page, stories, totalPages, seo } = data
  const graph = buildCollectionGraph(seo, ctx.site, ctx.baseUrl, {
    crumbs: [
      { name: 'الرئيسية', url: absoluteUrl('/', ctx.baseUrl) },
      { name: STORIES_TITLE, url: absoluteUrl(storiesPath(page), ctx.baseUrl) },
    ],
    // A story opens over this page and has no address of its own to list.
    items: [],
    searchEnabled: flags.search,
  })

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <Breadcrumbs items={[{ label: 'الرئيسية', href: '/' }, { label: STORIES_TITLE }]} />
        <header className="stories-header">
          <h1 className="article-title">{STORIES_TITLE}</h1>
          <p>{STORIES_INTRO}</p>
        </header>
        {stories.length > 0 ? (
          <StoryList stories={stories} layout="grid" />
        ) : (
          <EmptyState title="لا توجد قصص بعد" description="ستظهر هنا القصص فور إضافتها.">
            <EmptyStateLinks searchEnabled={flags.search} />
          </EmptyState>
        )}
        <Pagination page={page} totalPages={totalPages} hrefFor={storiesPath} />
      </main>
    </>
  )
}
