import { ArticleHero } from '@/components/ArticleHero'
import { ArticleTypeBadge } from '@/components/ArticleTypeBadge'
import { RichText } from '@/components/RichText'
import { AdSlot } from '@/features/ads/components/AdSlot'
import { bodyAdIndexes } from '@/features/ads/lib/positions'
import { getAdSlots } from '@/features/ads/lib/server'
import { NoPageScroll } from '@/features/article-panel/components/ArticlePanel'
import { OpenFullPage } from '@/features/article-panel/components/OpenFullPage'
import { ReadingTime } from '@/features/reading-time/components/ReadingTime'
import { ShareLinks } from '@/features/share-buttons/components/ShareLinks'
import { formatArticleTime, toIsoString } from '@/lib/format'
import { getFeatureFlags } from '@/lib/flags.server'
import { loadArticleForRender } from '@/lib/preview.server'
import { getSiteContext, relationDoc } from '@/lib/public'
import { absoluteUrl, articleIdFromSegment, articleShortPath } from '@/lib/urls'

export const dynamic = 'force-dynamic'

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** The story and the site's own ads, without the suggestions and lists of the full page. */
export default async function ArticlePanelPage({
  params,
}: {
  params: Promise<{ id: string; slug?: string[] }>
}) {
  const articleId = articleIdFromSegment((await params).id)
  const { article } = articleId ? await loadArticleForRender(articleId) : { article: null }
  // The full page knows redirects and shows the 404 page.
  if (!article) return <OpenFullPage />

  const [flags, ctx, ads] = await Promise.all([
    getFeatureFlags(),
    getSiteContext(),
    // Own ads only: AdSense forbids "floating box" ads (docs/26-ads.md).
    getAdSlots({ ownOnly: true }),
  ])
  const title = text(article.title)
  const excerpt = text(article.excerpt)
  const category = text(relationDoc(article.category)?.title)
  const author = text(article.authorName) || text(relationDoc(article.author)?.name)
  const publishedIso = toIsoString(article.publishedAt)
  const adIndexes = bodyAdIndexes(article.content?.root?.children)
  const insertions = new Map(
    [
      [adIndexes.first, <AdSlot key="ad-1" slots={ads} position="article_in_body_1" />] as const,
      [adIndexes.second, <AdSlot key="ad-2" slots={ads} position="article_in_body_2" />] as const,
    ].flatMap(([index, element]) => (index === null ? [] : [[index, element] as const])),
  )

  return (
    <NoPageScroll>
      <article>
        <AdSlot slots={ads} position="article_top" />
        <header className="article-header">
          <div className="article-kicker-row">
            {category ? (
              <span className="story-category" dir="auto">
                {category}
              </span>
            ) : null}
            <ArticleTypeBadge articleType={article.articleType} />
          </div>
          <h2 className="article-title" dir="auto">
            {title}
          </h2>
          {excerpt ? (
            <p className="article-excerpt" dir="auto">
              {excerpt}
            </p>
          ) : null}
          <div className="meta-row article-meta">
            {author ? <span dir="auto">{author}</span> : null}
            {publishedIso ? (
              <time dateTime={publishedIso}>{formatArticleTime(publishedIso)}</time>
            ) : null}
            {flags.readingTime ? <ReadingTime content={article.content} /> : null}
          </div>
        </header>
        <ArticleHero article={article} title={title} sizes="(max-width: 899px) 100vw, 672px" />
        <AdSlot slots={ads} position="article_before_body" />
        <div className="article-body-wrap">
          <RichText content={article.content} insertAfter={insertions} />
        </div>
        <AdSlot slots={ads} position="article_after_body" />
        {flags.shareButtons ? (
          <ShareLinks
            url={absoluteUrl(articleShortPath(article.id), ctx.baseUrl)}
            title={title}
            placement="end"
          />
        ) : null}
      </article>
    </NoPageScroll>
  )
}
