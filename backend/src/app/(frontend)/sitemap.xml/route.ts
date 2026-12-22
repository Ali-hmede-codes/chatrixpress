import { isTagPageIndexable } from '@/features/tags/lib/key'
import { getTrendingItems } from '@/features/trending/lib/server'
import { listPublicAuthors } from '@/lib/authors'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  findPublishedArticles,
  getAllCategories,
  getPublicPayload,
  getSiteContext,
  PUBLIC_READ,
  type AnyDoc,
} from '@/lib/public'
import {
  AUTHORS_INDEX_PATH,
  absoluteUrl,
  articlePath,
  categoryPath,
  pagePath,
  tagPath,
} from '@/lib/urls'
import {
  escapeXml,
  xmlDeclaration,
  xmlResponseHeaders,
} from '@/lib/xml'

export const dynamic = 'force-dynamic'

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

async function allPublishedArticles(): Promise<AnyDoc[]> {
  const all: AnyDoc[] = []
  for (let page = 1; page <= 50; page += 1) {
    const res = await findPublishedArticles({ limit: 1000, page, depth: 0 })
    all.push(...res.docs)
    if (page >= res.totalPages || res.docs.length < 1000) break
  }
  return all
}

/** `/sitemap.xml` (docs/07 section 4.1): published pages only, no drafts/admin/search/pagination. */
export async function GET() {
  const base = (await getSiteContext()).baseUrl
  const flags = await getFeatureFlags()

  const entries: SitemapEntry[] = [{ loc: absoluteUrl('/', base) }]

  const articles = await allPublishedArticles()
  for (const article of articles) {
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
  if (flags.tags && flags.tagPages) {
    const nowIso = new Date().toISOString()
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
      const count = await payload.count({
        collection: 'articles',
        where: {
          and: [
            { _status: { equals: 'published' } },
            { publishedAt: { less_than_equal: nowIso } },
            { tags: { in: [tag.id] } },
          ],
        },
        ...PUBLIC_READ,
      })
      if (!isTagPageIndexable(tag as { description?: string | null }, count.totalDocs)) {
        continue
      }
      entries.push({
        loc: absoluteUrl(tagPath(tag.slug), base),
        lastmod: toLastmod(tag.updatedAt),
      })
    }
  }

  // /trending only when enabled and it has at least one editorial item.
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

  return new Response(renderUrlset(entries), {
    status: 200,
    headers: xmlResponseHeaders(),
  })
}
