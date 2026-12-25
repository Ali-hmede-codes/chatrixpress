import { findPublishedArticles, getSiteContext, relationDoc } from '@/lib/public'
import { cachedPublicRead } from '@/lib/public-cache'
import { absoluteUrl, articlePath } from '@/lib/urls'
import { escapeXml, xmlDeclaration, xmlResponse } from '@/lib/xml'

export const dynamic = 'force-dynamic'

const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000
const NEWS_SITEMAP_LIMIT = 1000

/**
 * Google News sitemap `/news-sitemap.xml` (docs/07 section 4.2): published
 * articles from the last 48 hours only, newest first, max 1000 entries.
 */
export function GET() {
  return xmlResponse('news-sitemap', () => cachedPublicRead('news-sitemap.xml', buildNewsSitemap))
}

async function buildNewsSitemap(): Promise<string> {
  const now = new Date()
  const since = new Date(now.getTime() - NEWS_WINDOW_MS)

  const [ctx, res] = await Promise.all([
    getSiteContext(),
    findPublishedArticles({
      where: { publishedAt: { greater_than_equal: since.toISOString() } },
      limit: NEWS_SITEMAP_LIMIT,
      sort: '-publishedAt',
      depth: 2,
    }),
  ])

  const siteName = ctx.site.siteName
  const lines: string[] = [
    xmlDeclaration(),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
  ]

  let count = 0
  for (const article of res.docs) {
    if (!article || typeof article.title !== 'string' || !article.title.trim()) continue
    if (typeof article.slug !== 'string' || !article.slug.trim()) continue
    if (article._status !== 'published') continue

    const published = article.publishedAt ? new Date(article.publishedAt) : null
    if (!published || Number.isNaN(published.getTime())) continue
    if (published.getTime() < since.getTime() || published.getTime() > now.getTime()) continue

    const rawTags: unknown[] = Array.isArray(article.tags) ? article.tags : []
    const keywords: string[] = []
    for (const entry of rawTags) {
      const tag = relationDoc(entry)
      if (tag && typeof tag.title === 'string' && tag.title.trim()) {
        keywords.push(tag.title.trim())
      }
    }

    const loc = absoluteUrl(
      articlePath({ id: article.id, slug: article.slug }),
      ctx.baseUrl,
    )

    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(loc)}</loc>`)
    lines.push('    <news:news>')
    lines.push('      <news:publication>')
    lines.push(`        <news:name>${escapeXml(siteName)}</news:name>`)
    lines.push('        <news:language>ar</news:language>')
    lines.push('      </news:publication>')
    lines.push(
      `      <news:publication_date>${escapeXml(published.toISOString())}</news:publication_date>`,
    )
    lines.push(`      <news:title>${escapeXml(article.title.trim())}</news:title>`)
    if (keywords.length > 0) {
      lines.push(`      <news:keywords>${escapeXml(keywords.join(', '))}</news:keywords>`)
    }
    lines.push('    </news:news>')
    lines.push('  </url>')
    count += 1
  }

  // Search Console rejects a sitemap without any <url>. Google allows entries
  // without news metadata, so a quiet 48 hours lists the homepage only.
  if (count === 0) {
    lines.push(`  <url><loc>${escapeXml(absoluteUrl('/', ctx.baseUrl))}</loc></url>`)
  }

  lines.push('</urlset>')
  return lines.join('\n')
}
