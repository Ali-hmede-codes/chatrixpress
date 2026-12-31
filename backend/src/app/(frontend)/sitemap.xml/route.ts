import { getStoriesPage } from '@/features/stories/lib/server'
import { isTagPageIndexable } from '@/features/tags/lib/key'
import { getTrendingItems } from '@/features/trending/lib/server'
import { listPublicAuthors } from '@/lib/authors'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  getAllCategories,
  getPublicPayload,
  getSiteContext,
  PUBLIC_READ,
  type AnyDoc,
} from '@/lib/public'
import { cachedPublicRead } from '@/lib/public-cache'
import {
  AUTHORS_INDEX_PATH,
  absoluteUrl,
  articlePath,
  categoryPath,
  pagePath,
  storiesPath,
  tagPath,
} from '@/lib/urls'
import {
  escapeXml,
  xmlDeclaration,
  xmlResponse,
} from '@/lib/xml'

export const dynamic = 'force-dynamic'

/** Sitemap protocol limit per file; the newest articles are kept. */
const MAX_ARTICLES = 45_000
const SITEMAP_FRESH_MS = 5 * 60_000

type SitemapEntry = { loc: string; lastmod?: string | null }

function toLastmod(value: unknown): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function renderUrlset(entries: SitemapEntry[]): string {
  const lines: string[] = [
    xmlDeclaration(),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]
  const seen = new Set<string>()
  for (const entry of entries) {
    if (!entry.loc || seen.has(entry.loc)) continue
    seen.add(entry.loc)
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`)
    if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`)
    lines.push('  </url>')
  }
  lines.push('</urlset>')
  return lines.join('\n')
}

/** URL fields only: article bodies would make this read slow enough to time out. */
async function allPublishedArticles(withTags: boolean): Promise<AnyDoc[]> {
  const payload = await getPublicPayload()
  const res = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    select: { slug: true, updatedAt: true, ...(withTags ? { tags: true } : {}) },
    limit: MAX_ARTICLES,
    pagination: false,
    sort: '-publishedAt',
    depth: 0,
    ...PUBLIC_READ,
  })
  return res.docs as unknown as AnyDoc[]
}

/** `/sitemap.xml` (docs/07 section 4.1): published pages only, no drafts/admin/search/pagination. */
export function GET() {
  return xmlResponse('sitemap', () =>
    cachedPublicRead('sitemap.xml', buildSitemap, SITEMAP_FRESH_MS),
  )
}

async function buildSitemap(): Promise<string> {
  const base = (await getSiteContext()).baseUrl
  const flags = await getFeatureFlags()

  const entries: SitemapEntry[] = [{ loc: absoluteUrl('/', base) }]

  const withTags = flags.tags && flags.tagPages
  const articles = await allPublishedArticles(withTags)
  const publishedPerTag = new Map<string, number>()
  for (const article of articles) {
    for (const tagId of Array.isArray(article.tags) ? article.tags : []) {
      publishedPerTag.set(String(tagId), (publishedPerTag.get(String(tagId)) ?? 0) + 1)
    }
    if (typeof article.slug !== 'string' || !article.slug) continue
    entries.push({
      loc: absoluteUrl(articlePath({ id: article.id, slug: article.slug }), base),
      lastmod: toLastmod(article.updatedAt),
    })
  }

  const categories = await getAllCategories()
  for (const category of categories) {
    if (typeof category.slug !== 'string' || !category.slug) continue
    entries.push({
      loc: absoluteUrl(categoryPath(category, categories), base),
      lastmod: toLastmod((category as unknown as AnyDoc).updatedAt),
    })
  }

  const authors = await listPublicAuthors()
  if (authors.length > 0) {
    entries.push({ loc: absoluteUrl(AUTHORS_INDEX_PATH, base) })
    for (const author of authors) {
      entries.push({ loc: absoluteUrl(author.href, base) })
    }
  }

  const payload = await getPublicPayload()
  const pagesRes = await payload.find({
    collection: 'pages',
    where: { _status: { equals: 'published' } },
    limit: 1000,
    depth: 0,
    pagination: false,
    ...PUBLIC_READ,
  })
  for (const page of pagesRes.docs as unknown as AnyDoc[]) {
    if (typeof page.slug !== 'string' || !page.slug) continue
    entries.push({
      loc: absoluteUrl(pagePath(page.slug), base),
      lastmod: toLastmod(page.updatedAt),
    })
  }

  // Indexable tag hubs only when tags + tagPages are enabled.
  if (withTags) {
    const tagsRes = await payload.find({
      collection: 'tags',
      limit: 1000,
      depth: 0,
      pagination: false,
      ...PUBLIC_READ,
    })
    for (const tag of tagsRes.docs as unknown as AnyDoc[]) {
      if (typeof tag.slug !== 'string' || !tag.slug) continue
      if (typeof tag.id !== 'string' && typeof tag.id !== 'number') continue
      const count = publishedPerTag.get(String(tag.id)) ?? 0
      if (!isTagPageIndexable(tag as { description?: string | null }, count)) {
        continue
      }
      entries.push({
        loc: absoluteUrl(tagPath(tag.slug), base),
        lastmod: toLastmod(tag.updatedAt),
      })
    }
  }

  // /trending only when enabled and it has at least one item.
  if (flags.trending && flags.trendingPage) {
    const items = await getTrendingItems()
    if (items.length > 0) {
      let newest: string | null = null
      for (const item of items) {
        const stamp = toLastmod(item.updatedAt)
        if (stamp && (!newest || stamp > newest)) newest = stamp
      }
      entries.push({ loc: absoluteUrl('/trending', base), lastmod: newest })
    }
  }

  if (flags.stories) {
    const { stories } = await getStoriesPage(1)
    if (stories.length > 0) entries.push({ loc: absoluteUrl(storiesPath(), base) })
  }

  return renderUrlset(entries)
}
