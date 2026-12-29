import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'

import { ArticleTypeBadge } from '@/components/ArticleTypeBadge'
import { ArticleVideo } from '@/components/ArticleVideo'
import { AuthorAvatar } from '@/components/AuthorAvatar'
import { AuthorCard } from '@/components/AuthorCard'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { JsonLd } from '@/components/JsonLd'
import { MediaImage } from '@/components/MediaImage'
import { PreviewBar } from '@/components/PreviewBar'
import { RichText } from '@/components/RichText'
import { StoryList } from '@/components/StoryList'
import { TextSizeControl } from '@/components/TextSizeControl'
import { VideoBadge } from '@/components/VideoBadge'
import { AdSlot } from '@/features/ads/components/AdSlot'
import { bodyAdIndexes } from '@/features/ads/lib/positions'
import { getAdSlots } from '@/features/ads/lib/server'
import { RelatedArticles } from '@/features/related-articles/components/RelatedArticles'
import { getRelatedArticles } from '@/features/related-articles/lib/related'
import { ReadingTime } from '@/features/reading-time/components/ReadingTime'
import { ShareLinks } from '@/features/share-buttons/components/ShareLinks'
import { TagChips } from '@/features/tags/components/TagChips'
import { findPublicAuthorById } from '@/lib/authors'
import { articleTrail } from '@/lib/breadcrumbs'
import type { CategoryNode } from '@/lib/categories'
import { formatArticleTime, formatArticleUpdate, toIsoString } from '@/lib/format'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  findPublishedArticles,
  getAllCategories,
  getSiteContext,
  relationDoc,
  relationId,
  type AnyDoc,
} from '@/lib/public'
import { loadArticleForRender } from '@/lib/preview.server'
import { decodeRouteSegment, tryRedirect } from '@/lib/route-redirect'
import { getArticleSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import { buildArticleGraph } from '@/lib/seo/schema'
import { absoluteUrl, articlePath, authorPath, categoryPath } from '@/lib/urls'
import { parseUploadedVideo, parseVideoUrl } from '@/lib/video'

export const dynamic = 'force-dynamic'

type ArticleRouteParams = { id: string; slug?: string[] }

/**
 * Numeric article id with optional leading zeros. Leading-zero spellings are
 * accepted for lookup and then 308 to the canonical path (docs/07 section 1).
 */
function normalizeArticleId(raw: string): string | null {
  const match = /^0*([1-9]\d*)$/.exec(raw)
  return match ? match[1] : null
}

const NOT_FOUND_METADATA: Metadata = {
  title: 'الصفحة غير موجودة',
  robots: { index: false, follow: false },
}

/** Encoded requested path built from decoded route params (canonical encoding). */
function requestedArticlePath(id: string, slug?: string[]): string {
  const segments = [id, ...(Array.isArray(slug) ? slug : [])]
  return `/article/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`
}

export async function generateMetadata({
  params,
}: {
  params: Promise<ArticleRouteParams>
}): Promise<Metadata> {
  const { id } = await params
  const articleId = normalizeArticleId(id)
  if (!articleId) return NOT_FOUND_METADATA
  const { article, previewing } = await loadArticleForRender(articleId)
  if (!article) return NOT_FOUND_METADATA
  const ctx = await getSiteContext()
  const seo = getArticleSeo(article as never, ctx.site, {
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const metadata = buildMetadata(seo)
  return previewing ? { ...metadata, robots: { index: false, follow: false } } : metadata
}

export default async function ArticlePage({ params }: { params: Promise<ArticleRouteParams> }) {
  const { id, slug } = await params
  // Next 16 supplies dynamic route params percent-encoded (verified with
  // Arabic slugs). Decode before re-encoding so the canonical comparison works.
  const decodedSlug = Array.isArray(slug)
    ? slug.map((segment) => decodeRouteSegment(segment) ?? segment)
    : undefined
  const requestedPath = requestedArticlePath(id, decodedSlug)

  // Non-numeric / malformed id: redirect row check, then 404 (never 500).
  const articleId = normalizeArticleId(id)
  if (!articleId) {
    await tryRedirect(requestedPath)
    notFound()
  }

  const { article, previewing } = await loadArticleForRender(articleId)
  if (!article) {
    // Draft, unpublished, scheduled or unknown id: redirect lookup then 404.
    await tryRedirect(requestedPath)
    notFound()
  }

  // Only the exact canonical encoded /article/{id}/{encodedSlug} renders 200.
  const canonicalPath = articlePath(article as never)
  if (requestedPath !== canonicalPath) {
    permanentRedirect(canonicalPath)
  }

  const authorId = relationId(article.author)
  const [flags, ctx, allCategories, authorProfile, ads] = await Promise.all([
    getFeatureFlags(),
    getSiteContext(),
    getAllCategories(),
    authorId !== null ? findPublicAuthorById(authorId) : Promise.resolve(null),
    getAdSlots({ preview: previewing }),
  ])

  const site = ctx.site
  const timeZone = undefined
  const title = typeof article.title === 'string' ? article.title : ''
  const excerpt = typeof article.excerpt === 'string' ? article.excerpt.trim() : ''
  const categoryDoc = relationDoc(article.category)
  const categoryNode =
    categoryDoc && typeof categoryDoc.slug === 'string' && categoryDoc.slug
      ? (categoryDoc as unknown as CategoryNode)
      : null
  const categoryTitle =
    categoryDoc && typeof categoryDoc.title === 'string' && categoryDoc.title.trim()
      ? categoryDoc.title.trim()
      : categoryNode?.slug ?? ''

  const authorDoc = relationDoc(article.author)
  const snapshotAuthorName =
    (typeof article.authorName === 'string' && article.authorName.trim()) ||
    (authorDoc && typeof authorDoc.name === 'string' ? authorDoc.name.trim() : '')
  const authorName = authorProfile?.name || snapshotAuthorName
  const authorHref =
    authorProfile?.href ||
    (authorId !== null && authorName
      ? authorPath({ id: authorId, name: authorName })
      : null)

  const trail = articleTrail(title, categoryNode, allCategories)
  const seo = getArticleSeo(article as never, site, {
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const graph = buildArticleGraph(
    {
      article: article as never,
      seo,
      crumbs: trail.schema,
      authorUrl: authorHref ? absoluteUrl(authorHref, ctx.baseUrl) : null,
    },
    site,
    ctx.baseUrl,
    { searchEnabled: flags.search },
  )

  const cover = relationDoc(article.coverImage)
  const coverCaption =
    (typeof article.coverCaption === 'string' && article.coverCaption.trim()) ||
    (cover && typeof cover.caption === 'string' ? cover.caption.trim() : '')
  const coverCredit = cover && typeof cover.credit === 'string' ? cover.credit.trim() : ''

  const videoDoc = relationDoc(article.videoFile)
  const uploadedVideoTitle =
    videoDoc && typeof videoDoc.title === 'string' ? videoDoc.title.trim() : ''
  const video = parseUploadedVideo(videoDoc) ?? parseVideoUrl(article.videoUrl)
  const videoTitle =
    (typeof article.videoTitle === 'string' && article.videoTitle.trim()) ||
    uploadedVideoTitle ||
    ''

  const publishedIso = toIsoString(article.publishedAt)
  const updatedIso = toIsoString(article.updatedAt)
  const updatedText = formatArticleUpdate(article.publishedAt, article.updatedAt, { timeZone })

  // Latest works by the same author for the reading rail.
  // Related articles: automatic ranking by category and shared tags.
  // Latest news uses one query for every article page, so the short read cache
  // serves it; stories already on this page are left out below.
  const [latest, related, newest] = await Promise.all([
    authorProfile
      ? findPublishedArticles({
          where: { author: { equals: authorProfile.id } },
          limit: 3,
          excludeIds: [article.id],
          depth: 2,
        })
      : null,
    flags.relatedArticles ? getRelatedArticles(article, 3) : [],
    findPublishedArticles({ limit: 12, depth: 2 }),
  ])
  const authorLatest: AnyDoc[] = latest?.docs ?? []
  const shownIds = new Set([article, ...related, ...authorLatest].map((doc) => String(doc.id)))
  const latestNews = newest.docs.filter((doc) => !shownIds.has(String(doc.id))).slice(0, 5)

  const adIndexes = bodyAdIndexes(article.content?.root?.children)
  const bodyAds = new Map(
    [
      [adIndexes.first, 'article_in_body_1'] as const,
      [adIndexes.second, 'article_in_body_2'] as const,
    ].flatMap(([index, position]) =>
      index === null ? [] : [[index, <AdSlot key={position} slots={ads} position={position} />]],
    ),
  )

  return (
    <>
      <PreviewBar path={canonicalPath} show={previewing} />
      {previewing ? null : <JsonLd graph={graph} />}
      <main id="main" tabIndex={-1} className="site-container article-page pt-6 pb-10">
        <article className="article-shell">
          <AdSlot slots={ads} position="article_top" />
          <header className="article-header">
            <Breadcrumbs items={trail.visible} />
            <div className="article-lead">
              <div className="article-kicker-row">
                {categoryNode ? (
                  <Link href={categoryPath(categoryNode, allCategories)} className="story-category">
                    <span dir="auto">{categoryTitle}</span>
                  </Link>
                ) : null}
                <ArticleTypeBadge articleType={article.articleType} />
                <VideoBadge videoUrl={article.videoUrl} videoFile={article.videoFile} content={article.content} />
              </div>
              <h1 className="article-title" dir="auto">
                {title}
              </h1>
              {excerpt ? (
                <p className="article-excerpt" dir="auto">
                  {excerpt}
                </p>
              ) : null}
              <div className="article-byline-row">
                {authorProfile ? (
                  <Link href={authorProfile.href} className="article-byline">
                    <AuthorAvatar author={authorProfile} size="sm" />
                    <span className="article-byline-text">
                      <span className="article-byline-name" dir="auto">
                        {authorProfile.name}
                      </span>
                      {authorProfile.jobTitle ? (
                        <span className="article-byline-role" dir="auto">
                          {authorProfile.jobTitle}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                ) : authorName ? (
                  authorHref ? (
                    <Link href={authorHref} className="article-byline article-byline-plain">
                      {authorName}
                    </Link>
                  ) : (
                    <span className="article-byline article-byline-plain">{authorName}</span>
                  )
                ) : null}
                <div className="meta-row article-meta">
                  {publishedIso ? (
                    <time dateTime={publishedIso}>
                      {formatArticleTime(publishedIso, { timeZone })}
                    </time>
                  ) : null}
                  {updatedText && updatedIso ? (
                    <span>
                      آخر تحديث: <time dateTime={updatedIso}>{updatedText}</time>
                    </span>
                  ) : null}
                  {flags.readingTime ? <ReadingTime content={article.content} /> : null}
                </div>
                <div className="article-tools">
                  {flags.shareButtons && seo.canonical ? (
                    <ShareLinks url={seo.canonical} title={title} />
                  ) : null}
                  <TextSizeControl />
                </div>
              </div>
            </div>
          </header>

          <div className="article-layout">
            <div className="article-main">
              {video ? (
                <ArticleVideo
                  video={video}
                  title={videoTitle || title}
                  heading={videoTitle || null}
                  posterMedia={cover}
                  priority
                />
              ) : cover ? (
                <figure className="article-hero-figure">
                  <div className="article-hero-media">
                    <MediaImage
                      media={cover}
                      preferredSize="hero"
                      sizes="(max-width: 800px) 100vw, 768px"
                      priority
                      alt={
                        typeof cover.alt === 'string' && cover.alt.trim() ? cover.alt : title
                      }
                      cover
                    />
                  </div>
                  {coverCaption || coverCredit ? (
                    <figcaption dir="auto">
                      {coverCaption}
                      {coverCredit ? (
                        <span className="block text-xs mt-1">مصدر الصورة: {coverCredit}</span>
                      ) : null}
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}

              <AdSlot slots={ads} position="article_before_body" />

              <div className="article-body-wrap">
                <RichText content={article.content} insertAfter={bodyAds} />
              </div>

              <AdSlot slots={ads} position="article_after_body" />

              {flags.tags ? (
                <TagChips tags={article.tags} linkPages={flags.tagPages} />
              ) : null}

              {flags.shareButtons && seo.canonical ? (
                <ShareLinks url={seo.canonical} title={title} placement="end" />
              ) : null}
            </div>

            {related.length > 0 ? (
              <RelatedArticles
                articles={related}
                allCategories={allCategories}
                timeZone={timeZone}
              />
            ) : null}

            {authorProfile || authorLatest.length > 0 || latestNews.length > 0 || ads.article_rail ? (
              <aside className="article-rail" aria-label="الكاتب وآخر الأخبار">
                <AdSlot slots={ads} position="article_rail" />
                {authorProfile ? (
                  <AuthorCard
                    author={authorProfile}
                    variant="sidebar"
                    headingLevel="h2"
                  />
                ) : null}
                {authorLatest.length > 0 ? (
                  <section className="article-rail-card" aria-labelledby="author-latest-heading">
                    <h2 id="author-latest-heading" className="article-rail-title">
                      أحدث أعمال الكاتب
                    </h2>
                    <StoryList
                      articles={authorLatest}
                      allCategories={allCategories}
                      timeZone={timeZone}
                      variant="text"
                      showTime
                    />
                    {authorProfile ? (
                      <Link href={authorProfile.href} className="article-rail-link">
                        كل مقالات الكاتب
                      </Link>
                    ) : null}
                  </section>
                ) : null}
                {latestNews.length > 0 ? (
                  <section
                    className="article-rail-card article-rail-latest"
                    aria-labelledby="latest-news-heading"
                  >
                    <h2 id="latest-news-heading" className="article-rail-title">
                      آخر الأخبار
                    </h2>
                    <StoryList
                      articles={latestNews}
                      allCategories={allCategories}
                      timeZone={timeZone}
                      variant="text"
                      showTime
                    />
                  </section>
                ) : null}
              </aside>
            ) : null}
          </div>

          <AdSlot slots={ads} position="article_bottom" />

          {categoryNode ? (
            <div className="article-back">
              <Link href={categoryPath(categoryNode, allCategories)} className="btn">
                العودة إلى قسم {categoryTitle}
              </Link>
            </div>
          ) : null}
        </article>
      </main>
    </>
  )
}
