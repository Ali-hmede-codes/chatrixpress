import { NextResponse, type NextRequest } from 'next/server'

import { runArticleSearch } from '@/features/search/lib/query'
import {
  parseSearchPage,
  parseSearchQuery,
  SEARCH_PAGE_SIZE,
} from '@/features/search/lib/search'
import { getFeatureFlags } from '@/lib/flags.server'
import { relationDoc } from '@/lib/public'
import { articlePath } from '@/lib/urls'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, follow',
}

/**
 * Optional JSON search endpoint. It lives at `/api/site-search` so it does not
 * shadow Payload's public `search` collection REST route at `/api/search`.
 * The `/search` page uses the same query helpers through the Local API.
 */
export async function GET(request: NextRequest) {
  const flags = await getFeatureFlags()
  if (!flags.search) {
    return NextResponse.json(
      { ok: false, error: 'البحث في الموقع غير متاح حالياً.' },
      { status: 404, headers: NO_STORE_HEADERS },
    )
  }

  const params = request.nextUrl.searchParams
  const parsed = parseSearchQuery(params.get('q'))
  const page = parseSearchPage(params.get('page'))

  if (!parsed.raw) {
    return NextResponse.json(
      {
        ok: true,
        query: '',
        page: 1,
        pageSize: SEARCH_PAGE_SIZE,
        totalDocs: 0,
        totalPages: 0,
        results: [],
      },
      { headers: NO_STORE_HEADERS },
    )
  }

  const outcome = await runArticleSearch(parsed.tokens, page)
  if (!outcome.ok) {
    return NextResponse.json(
      { ok: false, error: 'تعذّر إجراء البحث حالياً.' },
      { status: 500, headers: NO_STORE_HEADERS },
    )
  }

  const totalPages = Math.max(1, outcome.totalPages)
  const effectivePage = outcome.page > totalPages ? totalPages : Math.max(1, outcome.page)

  return NextResponse.json(
    {
      ok: true,
      query: parsed.raw,
      page: effectivePage,
      pageSize: SEARCH_PAGE_SIZE,
      totalDocs: outcome.totalDocs,
      totalPages: outcome.totalPages,
      results: outcome.articles.map((article) => {
        const category = relationDoc(article.category)
        return {
          id: article.id,
          title: article.title,
          slug: article.slug,
          url: articlePath(article as never),
          excerpt: typeof article.excerpt === 'string' ? article.excerpt : '',
          publishedAt: article.publishedAt ?? null,
          categoryTitle:
            category && typeof category.title === 'string' ? category.title : null,
        }
      }),
    },
    { headers: NO_STORE_HEADERS },
  )
}
