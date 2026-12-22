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
import { VideoBadge } from '@/components/VideoBadge'
import { RelatedArticles } from '@/features/related-articles/components/RelatedArticles'
import { getRelatedArticles } from '@/features/related-articles/lib/related'
import { ReadingTime } from '@/features/reading-time/components/ReadingTime'
import { ShareLinks } from '@/features/share-buttons/components/ShareLinks'
import { TagChips } from '@/features/tags/components/TagChips'
import { findPublicAuthorById } from '@/lib/authors'
import { articleTrail } from '@/lib/breadcrumbs'
import type { CategoryNode } from '@/lib/categories'
import { formatDate, toIsoString } from '@/lib/format'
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
  const [flags, ctx, allCategories, authorProfile] = await Promise.all([
    getFeatureFlags(),
    getSiteContext(),
    getAllCategories(),
    authorId !== null ? findPublicAuthorById(authorId) : Promise.resolve(null),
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
  const showUpdated =
    Boolean(publishedIso && updatedIso) &&
    new Date(updatedIso as string).getTime() - new Date(publishedIso as string).getTime() >= 60_000

  // Latest works by the same author for the reading rail.
  let authorLatest: AnyDoc[] = []
  if (authorProfile) {
    const latest = await findPublishedArticles({
      where: { author: { equals: authorProfile.id } },
      limit: 3,
      excludeIds: [article.id],
      depth: 2,
    })
    authorLatest = latest.docs.filter((doc) => String(doc.id) !== String(article.id)).slice(0, 3)
  }

  // ---- Related articles: automatic ranking by category and shared tags ------
  let related: AnyDoc[] = []
  if (flags.relatedArticles) {
    related = await getRelatedArticles(article, 3)
  }

  return (
    <>
      <PreviewBar path={canonicalPath} show={previewing} />
      {previewing ? null : <JsonLd graph={graph} />}
      <main id="main" tabIndex={-1} className="site-container article-page pt-6 pb-10">
        <article className="article-shell">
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
                    <time dateTime={publishedIso}>{formatDate(publishedIso, { timeZone })}</time>
                  ) : null}
                  {showUpdated && updatedIso ? (
                    <span>
                      آخر تحديث:{' '}
                      <time dateTime={updatedIso}>{formatDate(updatedIso, { timeZone })}</time>
                    </span>
                  ) : null}
                  {flags.readingTime ? <ReadingTime content={article.content} /> : null}
                </div>
              </div>
            </div>

            {flags.shareButtons && seo.canonical ? (
              <ShareLinks url={seo.canonical} title={title} />
            ) : null}
          </header>

          {video ? (
            <ArticleVideo
              video={video}
              title={videoTitle || title}
              caption={videoTitle || null}
              posterMedia={cover}
              priority
            />
          ) : cover ? (
            <figure className="article-hero-figure">
              <div className="article-hero-media">
                <MediaImage
                  media={cover}
                  preferredSize="hero"
                  sizes="(max-width: 900px) 100vw, (max-width: 1200px) 960px, 1080px"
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

          <div className="article-layout">
            <div className="article-main">
              <div className="article-body-wrap">
                <RichText content={article.content} />
              </div>

              {flags.tags ? (
                <TagChips tags={article.tags} linkPages={flags.tagPages} />
              ) : null}
            </div>

            {authorProfile || authorLatest.length > 0 ? (
              <aside className="article-rail" aria-label="ملف الكاتب وأحدث أعماله">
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
                    />
                    {authorProfile ? (
                      <Link href={authorProfile.href} className="article-rail-link">
                        كل مقالات الكاتب
                      </Link>
                    ) : null}
                  </section>
                ) : null}
              </aside>
            ) : null}
          </div>

          {related.length > 0 ? (
            <RelatedArticles
              articles={related}
              allCategories={allCategories}
              timeZone={timeZone}
            />
          ) : null}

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
