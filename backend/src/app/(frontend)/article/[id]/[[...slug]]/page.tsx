import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'

import { ArticleTypeBadge } from '@/components/ArticleTypeBadge'
import { ArticleVideo } from '@/components/ArticleVideo'
import { AuthorAvatar } from '@/components/AuthorAvatar'
import { AuthorCard } from '@/components/AuthorCard'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { JsonLd } from '@/components/JsonLd'
import { ListenPlayer } from '@/components/ListenPlayer'
import { MediaImage } from '@/components/MediaImage'
import { PreviewBar } from '@/components/PreviewBar'
import { ReadingProgress } from '@/components/ReadingProgress'
import { RichText } from '@/components/RichText'
import { SectionHeader } from '@/components/SectionHeader'
import { StoryRows } from '@/components/StoryRows'
import { TextSizeControl } from '@/components/TextSizeControl'
import { VideoBadge } from '@/components/VideoBadge'
import { AdSlot } from '@/features/ads/components/AdSlot'
import { bodyAdIndexes } from '@/features/ads/lib/positions'
import { getAdSlots } from '@/features/ads/lib/server'
import { RelatedArticles } from '@/features/related-articles/components/RelatedArticles'
import { SuggestedArticles } from '@/features/related-articles/components/SuggestedArticles'
import { getRelatedArticles } from '@/features/related-articles/lib/related'
import { suggestionIndex } from '@/features/related-articles/lib/suggest'
import { ReadingTime } from '@/features/reading-time/components/ReadingTime'
import { HeadingLinkButton } from '@/features/share-buttons/components/HeadingLinkButton'
import { ShareLinks } from '@/features/share-buttons/components/ShareLinks'
import { TagChips } from '@/features/tags/components/TagChips'
import { TopicsBar } from '@/features/tags/components/TopicsBar'
import { commonTopics } from '@/features/tags/lib/topics'
import { findPublicAuthorById } from '@/lib/authors'
import { articleTrail } from '@/lib/breadcrumbs'
import type { CategoryNode } from '@/lib/categories'
import { formatArticleTime, formatArticleUpdate, toIsoString } from '@/lib/format'
import { getFeatureFlags } from '@/lib/flags.server'
import { lexicalToPlainText } from '@/lib/lexical'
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
import {
  absoluteUrl,
  articleIdFromSegment,
  articlePath,
  articleShortPath,
  authorPath,
  categoryPath,
} from '@/lib/urls'
import { parseUploadedVideo, parseVideoUrl } from '@/lib/video'

export const dynamic = 'force-dynamic'

type ArticleRouteParams = { id: string; slug?: string[] }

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
  const articleId = articleIdFromSegment(id)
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
  const articleId = articleIdFromSegment(id)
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
  const shareUrl = absoluteUrl(articleShortPath(article.id as string | number), ctx.baseUrl)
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

  const blocks = article.content?.root?.children
  const adIndexes = bodyAdIndexes(blocks)
  const suggestAt = flags.relatedArticles
    ? suggestionIndex(blocks, [adIndexes.first, adIndexes.second])
    : null

  // Related articles: automatic ranking by category and shared tags. Long
  // stories show the first two inside the text and the rest at the end.
  // Latest news uses one query for every article page, so the short read cache
  // serves it. No story is offered twice on the page.
  const [byAuthor, relatedAll, newest] = await Promise.all([
    authorProfile
      ? findPublishedArticles({
          where: { author: { equals: authorProfile.id } },
          limit: 9,
          excludeIds: [article.id],
          depth: 2,
        })
      : null,
    flags.relatedArticles ? getRelatedArticles(article, suggestAt === null ? 3 : 5) : [],
    findPublishedArticles({ limit: 20, depth: 2 }),
  ])
  const suggested = suggestAt === null ? [] : relatedAll.slice(0, 2)
  const related = relatedAll.slice(suggested.length)
  const shownIds = new Set([article, ...relatedAll].map((doc) => String(doc.id)))
  const takeUnseen = (docs: AnyDoc[], limit: number) => {
    const list = docs.filter((doc) => doc.title && !shownIds.has(String(doc.id))).slice(0, limit)
    list.forEach((doc) => shownIds.add(String(doc.id)))
    return list
  }
  const authorLatest = takeUnseen(byAuthor?.docs ?? [], 4)
  const latestNews = takeUnseen(newest.docs, 6)
  const topics = flags.tags && flags.tagPages ? commonTopics(newest.docs, 8) : []

  const insertions = new Map(
    [
      [adIndexes.first, <AdSlot key="ad-1" slots={ads} position="article_in_body_1" />] as const,
      [adIndexes.second, <AdSlot key="ad-2" slots={ads} position="article_in_body_2" />] as const,
      [
        suggested.length > 0 ? suggestAt : null,
        <SuggestedArticles key="suggested" articles={suggested} />,
      ] as const,
    ].flatMap(([index, element]) => (index === null ? [] : [[index, element] as const])),
  )
  const canShare = flags.shareButtons && Boolean(seo.canonical)

  return (
    <>
      <PreviewBar path={canonicalPath} show={previewing} />
      {previewing ? null : <JsonLd graph={graph} />}
      <main id="main" tabIndex={-1} className="site-container article-page pt-6 pb-10">
        <ReadingProgress targetId="article-body" />
        <article className="article-shell">
          <AdSlot slots={ads} position="article_top" />
          <TopicsBar topics={topics} />

          <div className="article-layout">
            <div className="article-story">
              <header className="article-header">
                <Breadcrumbs items={trail.visible} />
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
                {authorProfile ? (
                  <Link href={authorProfile.href} className="article-byline">
                    <AuthorAvatar author={authorProfile} size="md" />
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
                </div>
                <div className="article-tools">
                  {canShare ? <ShareLinks url={shareUrl} title={title} /> : null}
                  <div className="article-tools-reading">
                    {flags.readingTime ? <ReadingTime content={article.content} /> : null}
                    <TextSizeControl />
                  </div>
                </div>
              </header>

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

              <ListenPlayer
                key={String(article.id)}
                bodyId="article-body"
                length={lexicalToPlainText(article.content).length}
              />

              <div className="article-body-wrap" id="article-body">
                <RichText
                  content={article.content}
                  insertAfter={insertions}
                  headingAction={
                    canShare ? (id) => <HeadingLinkButton url={shareUrl} id={id} /> : undefined
                  }
                />
              </div>

              <AdSlot slots={ads} position="article_after_body" />

              {flags.tags ? <TagChips tags={article.tags} linkPages={flags.tagPages} /> : null}

              {canShare ? <ShareLinks url={shareUrl} title={title} placement="end" /> : null}

              {authorProfile ? (
                <AuthorCard author={authorProfile} variant="article" headingLevel="h2" />
              ) : null}
            </div>

            {/* Only the ad stands beside the story; without one the story is centred. */}
            {ads.article_rail ? (
              <aside className="article-rail" aria-label="إعلان جانبي">
                <AdSlot slots={ads} position="article_rail" />
              </aside>
            ) : null}
          </div>

          {authorProfile && authorLatest.length > 0 ? (
            <section className="section-block article-more" aria-labelledby="author-latest-heading">
              <SectionHeader
                id="author-latest-heading"
                title="المزيد من مقالات الكاتب"
                href={authorProfile.href}
                moreLabel="كل المقالات"
              />
              <StoryRows
                articles={authorLatest}
                allCategories={allCategories}
                timeZone={timeZone}
                showExcerpt
              />
            </section>
          ) : null}

          {related.length > 0 ? (
            <RelatedArticles articles={related} allCategories={allCategories} timeZone={timeZone} />
          ) : null}

          {latestNews.length > 0 ? (
            <section className="section-block article-more" aria-labelledby="latest-news-heading">
              <SectionHeader id="latest-news-heading" title="آخر الأخبار" />
              <StoryRows articles={latestNews} allCategories={allCategories} timeZone={timeZone} />
            </section>
          ) : null}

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
