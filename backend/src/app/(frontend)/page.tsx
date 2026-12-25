import type { Metadata } from 'next'
import { cache } from 'react'

import { ArticleCard } from '@/components/ArticleCard'
import { AuthorsSection } from '@/components/AuthorsSection'
import { EmptyState } from '@/components/EmptyState'
import { JsonLd } from '@/components/JsonLd'
import { LeadStory } from '@/components/LeadStory'
import { NewsTicker } from '@/components/NewsTicker'
import { NewsTickerBar } from '@/components/NewsTickerBar'
import { SectionHeader } from '@/components/SectionHeader'
import { StoryList } from '@/components/StoryList'
import { HomepageSectionDesign } from '@/features/homepage-sections/components/SectionDesign'
import { SectionViews } from '@/features/homepage-sections/components/SectionViews'
import { HomepageTopLeadList } from '@/features/homepage-top/LeadListCards'
import type {
  HomepageSectionData,
  HomepageSectionSidePanel,
  HomepageSectionSubcategory,
} from '@/features/homepage-sections/components/types'
import { buildHomepageSectionChips } from '@/features/homepage-sections/chips'
import {
  homepageSectionArticleCount,
  normalizeHomepageSectionLayout,
  type HomepageSectionLayoutKey,
} from '@/features/homepage-sections/layouts'
import {
  selectHomepageLeadStories,
  selectHomepageTopArticles,
} from '@/features/homepage-top/lead'
import { normalizeHomepageTopLayout } from '@/features/homepage-top/layouts'
import { normalizeQuickNewsItems } from '@/features/quick-news/lib'
import {
  normalizeHomepageTickerSource,
  tickerSourceVisibility,
} from '@/features/quick-news/sources'
import { TrendingSection } from '@/features/trending/components/TrendingSection'
import {
  selectHomepageTrending,
  TRENDING_HOME_LIMIT,
} from '@/features/trending/lib/trending'
import {
  getCategoryChipNodes,
  getCategoryAndDescendantIds,
  parentIdOf,
  type CategoryNode,
} from '@/lib/categories'
import { listPublicAuthors } from '@/lib/authors'
import { getFeatureFlags } from '@/lib/flags.server'
import {
  findGlobalDoc,
  findPublishedArticles,
  getAllCategories,
  getSiteContext,
  relationDoc,
  relationId,
  type AnyDoc,
} from '@/lib/public'
import { buildMetadata } from '@/lib/seo/metadata'
import { getHomepageSeo } from '@/lib/seo/effective'
import { buildHomeGraph } from '@/lib/seo/schema'
import { categoryPath } from '@/lib/urls'

export const dynamic = 'force-dynamic'

const DEFAULT_BREAKING_WINDOW_HOURS = 24
const SECONDARY_LIMIT = 4
const TOP_LEAD_LIMIT = 8
const LATEST_LIMIT = 8
const MAX_SECTIONS = 8

function breakingWindowMs(): number {
  const configured = Number(process.env.BREAKING_WINDOW_HOURS)
  const hours =
    Number.isFinite(configured) && configured > 0
      ? configured
      : DEFAULT_BREAKING_WINDOW_HOURS
  return hours * 60 * 60 * 1000
}

function publishedTime(doc: AnyDoc): number {
  const value = typeof doc.publishedAt === 'string' ? doc.publishedAt : null
  const ms = value ? Date.parse(value) : 0
  return Number.isFinite(ms) ? ms : 0
}

/** Ensure urgent stories are always present in the ticker, newest first. */
function mergeTickerStories(latest: AnyDoc[], breaking: AnyDoc[]): AnyDoc[] {
  const byId = new Map<string, AnyDoc>()
  for (const doc of [...breaking, ...latest]) byId.set(String(doc.id), doc)
  return Array.from(byId.values()).sort((a, b) => publishedTime(b) - publishedTime(a))
}

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getSiteContext()
  const seo = getHomepageSeo(ctx.site, { baseUrl: ctx.baseUrl, ogLocale: ctx.ogLocale })
  return buildMetadata(seo)
}

function uniqueIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  const out: Array<string | number> = []
  const seen = new Set<string>()
  for (const value of values) {
    const id = relationId(value)
    if (id === null) continue
    const key = String(id)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(id)
  }
  return out
}

type HomepageSectionDef = {
  rowId: string
  layout: HomepageSectionLayoutKey
  category: AnyDoc
  node: CategoryNode
  categoryTitle: string
  categoryHref: string
  limit: number
  articleCount: number
  children: CategoryNode[]
  chipCategories: CategoryNode[]
  sideCategoryIds: Array<string | number>
  showSubcategories: boolean
}

type PublishedArticlesResult = Awaited<ReturnType<typeof findPublishedArticles>>

function emptyArticleResult(): PublishedArticlesResult {
  return { docs: [], totalDocs: 0, totalPages: 0, page: 1 }
}

/** Resolve prefetched pinned docs in the order stored on the homepage. */
function pinnedDocsInOrder(
  ids: Array<string | number>,
  byId: Map<string, AnyDoc>,
): AnyDoc[] {
  const ordered: AnyDoc[] = []
  for (const id of ids) {
    const doc = byId.get(String(id))
    if (doc) ordered.push(doc)
  }
  return ordered
}

/**
 * Newest articles of a category and its descendants. Request-memoized because
 * the same subcategory can appear in several sections.
 */
const findCategoryArticles = cache(
  async (categoryId: string | number, limit: number): Promise<AnyDoc[]> => {
    const ids = getCategoryAndDescendantIds(categoryId, await getAllCategories())
    const res = await findPublishedArticles({
      where: { category: { in: ids } },
      limit,
      sort: '-publishedAt',
      depth: 2,
    })
    return res.docs
  },
)

function sectionCategory(node: CategoryNode, allCategories: CategoryNode[]) {
  return {
    id: node.id,
    title:
      typeof node.title === 'string' && node.title.trim() ? node.title.trim() : node.slug,
    href: categoryPath(node as never, allCategories),
  }
}

async function loadHomepageSections(
  sectionDefs: HomepageSectionDef[],
  allCategories: CategoryNode[],
) {
  return Promise.all(
    sectionDefs.map(async (section) => {
      const visibleSubcategories = section.showSubcategories
        ? section.chipCategories.filter(
            (child) => typeof child.slug === 'string' && child.slug,
          )
        : []
      const [articles, subcategories, sidePanelsRaw] = await Promise.all([
        findCategoryArticles(section.node.id, section.articleCount),
        Promise.all(
          visibleSubcategories.map(
            async (child): Promise<HomepageSectionSubcategory> => ({
              category: sectionCategory(child, allCategories),
              articles: await findCategoryArticles(child.id, section.articleCount),
            }),
          ),
        ),
        section.layout === 'pressPanels' && section.sideCategoryIds.length > 0
          ? Promise.all(
              section.sideCategoryIds.map(async (sideId) => {
                const sideNode = allCategories.find(
                  (candidate) => String(candidate.id) === String(sideId),
                )
                if (!sideNode || typeof sideNode.slug !== 'string' || !sideNode.slug) return null
                const sideArticles = await findCategoryArticles(sideNode.id, 2)
                if (sideArticles.length === 0) return null
                return {
                  category: sectionCategory(sideNode, allCategories),
                  articles: sideArticles,
                } satisfies HomepageSectionSidePanel
              }),
            ).then((panels) =>
              panels.filter((panel): panel is HomepageSectionSidePanel => panel !== null),
            )
          : Promise.resolve([] as HomepageSectionSidePanel[]),
      ])

      const chips = buildHomepageSectionChips({
        layout: section.layout,
        categoryTitle: section.categoryTitle,
        categoryHref: section.categoryHref,
        children: subcategories.map(({ category }) => ({
          label: category.title,
          href: category.href,
          categoryId: String(category.id),
        })),
        showSubcategories: section.showSubcategories,
      })

      const view: HomepageSectionData = {
        id: section.rowId,
        layout: section.layout,
        category: {
          id: section.node.id,
          title: section.categoryTitle,
          href: section.categoryHref,
        },
        articles,
        chips,
        subcategories,
        sidePanels: sidePanelsRaw,
      }
      return { ...section, articles, view }
    }),
  )
}

export default async function HomePage() {
  const [
    flags,
    ctx,
    homepage,
    allCategories,
    publicAuthors,
    quickBreakingGlobal,
  ] = await Promise.all([
    getFeatureFlags(),
    getSiteContext(),
    findGlobalDoc('homepage', 0),
    getAllCategories(),
    listPublicAuthors(4),
    findGlobalDoc('breaking-news', 0),
  ])

  const now = new Date()
  const site = ctx.site
  const seo = getHomepageSeo(site, { baseUrl: ctx.baseUrl, ogLocale: ctx.ogLocale })
  const graph = buildHomeGraph(seo, site, ctx.baseUrl, { searchEnabled: flags.search })
  const topLayout = normalizeHomepageTopLayout(homepage?.topLayout)

  const trendingIds = uniqueIds(homepage?.trendingStories)
  const breakingEnabled = flags.breaking && homepage?.showBreaking !== false
  const trendingEnabled = flags.trending && homepage?.showTrending !== false
  const topBarSource = normalizeHomepageTickerSource(homepage?.topBarSource)
  const tickerSource = normalizeHomepageTickerSource(homepage?.tickerSource)
  const topBarVisibility = tickerSourceVisibility(topBarSource)
  const railVisibility = tickerSourceVisibility(tickerSource)

  // ---- Category sections ---------------------------------------------------
  const rawSections: AnyDoc[] = Array.isArray(homepage?.sections) ? homepage.sections : []
  const sectionDefs: HomepageSectionDef[] = []
  for (const raw of rawSections.slice(0, MAX_SECTIONS)) {
    const populated = relationDoc(raw?.category)
    const id = relationId(raw?.category)
    const node =
      allCategories.find((category) => String(category.id) === String(id)) ?? populated
    if (!node || typeof node.slug !== 'string' || !node.slug) continue
    const rawLimit = Number(raw?.limit)
    const limit = Number.isFinite(rawLimit)
      ? Math.min(8, Math.max(2, Math.trunc(rawLimit)))
      : 4
    const categoryDoc: AnyDoc = {
      ...node,
      ...(populated ?? {}),
    }
    const layout = normalizeHomepageSectionLayout(raw?.layout)
    const categoryTitle =
      typeof categoryDoc.title === 'string' && categoryDoc.title.trim()
        ? categoryDoc.title.trim()
        : categoryDoc.slug
    const categoryHref = categoryPath(categoryDoc as never, allCategories)
    const children = allCategories.filter(
      (candidate) => String(parentIdOf(candidate.parent) ?? '') === String(node.id),
    )
    const chipCategories = getCategoryChipNodes(node.id, allCategories)
    const explicitSideIds = [raw?.sideCategoryOne, raw?.sideCategoryTwo]
      .map((value) => relationId(value))
      .filter((value): value is string | number => value !== null)
    const sideCategoryIds =
      layout === 'pressPanels'
        ? uniqueIds([...explicitSideIds, ...children.map((child) => child.id)]).slice(0, 2)
        : []
    const showSubcategories = raw?.showSubcategories !== false
    sectionDefs.push({
      rowId: String(raw?.id ?? `${String(node.id)}-${sectionDefs.length}`),
      layout,
      category: categoryDoc,
      node: {
        id: node.id,
        slug: node.slug,
        title: categoryDoc.title,
        parent: node.parent,
      },
      categoryTitle,
      categoryHref,
      limit,
      articleCount: homepageSectionArticleCount(layout, limit),
      children,
      chipCategories,
      sideCategoryIds,
      showSubcategories,
    })
  }
  const sectionsPromise = loadHomepageSections(sectionDefs, allCategories)

  // ---- Shared reads: latest, breaking, trending pins and sections ----------
  const [latestRes, breakingRes, pinnedTrendingRes, activeTrendingRes, sections] =
    await Promise.all([
      findPublishedArticles({ limit: LATEST_LIMIT, depth: 2 }),
      breakingEnabled
        ? findPublishedArticles({
            where: {
              breaking: { equals: true },
              publishedAt: {
                // Whole minutes keep the shared read's cache key stable.
                greater_than_equal: new Date(
                  Math.floor((now.getTime() - breakingWindowMs()) / 60_000) * 60_000,
                ).toISOString(),
              },
            },
            limit: 5,
            sort: '-publishedAt',
            depth: 2,
          })
        : Promise.resolve(emptyArticleResult()),
      trendingIds.length > 0
        ? findPublishedArticles({
            where: { id: { in: trendingIds } },
            limit: trendingIds.length,
            depth: 2,
          })
        : Promise.resolve(emptyArticleResult()),
      trendingEnabled
        ? findPublishedArticles({
            where: { trending: { equals: true } },
            limit: 20,
            sort: '-trendingUntil',
            depth: 2,
          })
        : Promise.resolve(emptyArticleResult()),
      sectionsPromise,
    ])
  const latest = latestRes.docs
  const breaking: AnyDoc[] = breakingRes.docs
  const breakingIds = breaking.map((article) => article.id)

  const pinnedById = new Map<string, AnyDoc>()
  for (const doc of pinnedTrendingRes.docs) pinnedById.set(String(doc.id), doc)
  // The top lead is never editorially pinned: use the newest articles from
  // every category, skipping active breaking leads to avoid ticker duplicates.
  const { main, secondary } = selectHomepageLeadStories(
    latest,
    breakingIds,
    SECONDARY_LIMIT,
  )
  const tickerItems = mergeTickerStories(latest, breaking)

  const manualBreakingItems = normalizeQuickNewsItems(
    quickBreakingGlobal?.items,
    'breaking',
  )
  const activeManualBreaking =
    flags.breaking && homepage?.showBreaking !== false ? manualBreakingItems : []
  const tickerManualItems = activeManualBreaking.map((item) => ({
    ...item,
    breaking: true,
  }))
  const topBarArticles = topBarVisibility.showArticles ? tickerItems : []
  const topBarBreakingIds = topBarVisibility.showArticles ? breakingIds : []
  const topBarManualItems = topBarVisibility.showBreaking ? activeManualBreaking : []
  const railArticles = railVisibility.showArticles ? tickerItems : []
  const railBreakingIds = railVisibility.showArticles ? breakingIds : []
  const railManualItems = railVisibility.showBreaking ? tickerManualItems : []
  const railBreakingActive = railBreakingIds.length > 0 || railManualItems.length > 0
  const railHighlightId =
    railManualItems.length > 0
      ? railManualItems[0]?.id ?? null
      : railVisibility.showArticles
        ? breaking[0]?.id ?? null
        : null

  // ---- Combined top design: main + أخبار أخرى + four cards ------------------
  const topArticles = selectHomepageTopArticles(
    main,
    secondary,
    latest,
    TOP_LEAD_LIMIT,
  )

  // ---- Trending (editorial only; never views/likes) ------------------------
  let trendingItems: AnyDoc[] = []
  if (trendingEnabled) {
    const pinnedTrending = pinnedDocsInOrder(trendingIds, pinnedById)
    const selected = selectHomepageTrending<AnyDoc & { id: string | number }>({
      pinned: pinnedTrending,
      activeCandidates: activeTrendingRes.docs,
      fallbackCandidates: latest,
      now,
      limit: TRENDING_HOME_LIMIT,
    })
    trendingItems = selected.combined
  }

  const timeZone = undefined
  const showTrendingSection = trendingItems.length > 0
  const hasHomeTicker = railArticles.length > 0 || railManualItems.length > 0

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container home-page">
        <h1 className="sr-only">{site.siteName}</h1>

        <NewsTickerBar
          articles={topBarArticles}
          breakingIds={topBarBreakingIds}
          manualBreaking={topBarManualItems}
          timeZone={timeZone}
          label={topBarVisibility.topBarLabel}
        />

        {main ? (
          topLayout === 'leadListCards' ? (
            <div
              className={`home-top-shell${hasHomeTicker ? '' : ' home-top-shell-single'}`}
            >
              <HomepageTopLeadList articles={topArticles} timeZone={timeZone} />
              {hasHomeTicker ? (
                <aside className="home-top-shell-side" aria-label="آخر الأخبار">
                  <NewsTicker
                    articles={railArticles}
                    breakingIds={railBreakingIds}
                    highlightId={railHighlightId}
                    breakingActive={railBreakingActive}
                    timeZone={timeZone}
                    variant="rail"
                    manualItems={railManualItems}
                    maxRows={5}
                  />
                </aside>
              ) : null}
            </div>
          ) : (
            <section
              className={`home-top${
                hasHomeTicker ? '' : ' home-top-single'
              }`}
              aria-label="أبرز الأخبار"
            >
              <div className="home-top-main">
                <LeadStory
                  article={main}
                  priority
                  allCategories={allCategories}
                  timeZone={timeZone}
                />
              </div>
              {hasHomeTicker ? (
                <aside className="home-top-side" aria-label="آخر الأخبار">
                  <NewsTicker
                    articles={railArticles}
                    breakingIds={railBreakingIds}
                    highlightId={railHighlightId}
                    breakingActive={railBreakingActive}
                    timeZone={timeZone}
                    variant="rail"
                    manualItems={railManualItems}
                  />
                </aside>
              ) : null}
            </section>
          )
        ) : (
          <EmptyState
            title="لا توجد أخبار منشورة بعد"
            description="ستظهر هنا آخر الأخبار والأقسام فور نشر أول مقال."
          />
        )}

        {topLayout === 'classic' && main && secondary.length > 0 ? (
          <section className="home-secondary" aria-labelledby="home-other-stories">
            <SectionHeader id="home-other-stories" title="أخبار أخرى" />
            <StoryList
              articles={secondary}
              allCategories={allCategories}
              timeZone={timeZone}
              variant="media"
            />
          </section>
        ) : null}

        {showTrendingSection ? (
          <div className="home-trending">
            <TrendingSection
              items={trendingItems}
              showMoreHref={flags.trendingPage ? '/trending' : null}
              timeZone={timeZone}
              now={now}
            />
          </div>
        ) : null}

        {main
          ? sections.map((section) => {
              if (section.articles.length === 0) return null
              if (section.layout !== 'cards') {
                return (
                  <HomepageSectionDesign
                    key={section.view.id}
                    section={section.view}
                    timeZone={timeZone}
                  />
                )
              }
              const headingId = `${section.view.id}-heading`
              return (
                <section
                  key={section.view.id}
                  className="section-block"
                  data-section-layout={section.layout}
                  aria-labelledby={headingId}
                >
                  <SectionHeader
                    id={headingId}
                    title={section.view.category.title}
                    titleHref={section.view.category.href}
                    href={section.view.category.href}
                  />
                  <SectionViews
                    section={section.view}
                    renderBody={({ articles }) => (
                      <div
                        className={`card-grid article-grid article-grid-count-${Math.min(4, articles.length)}`}
                      >
                        {articles.map((article) => (
                          <ArticleCard
                            key={String(article.id)}
                            article={article}
                            variant="grid"
                            allCategories={allCategories}
                            timeZone={timeZone}
                          />
                        ))}
                      </div>
                    )}
                  />
                </section>
              )
            })
          : null}

        {publicAuthors.length > 0 ? <AuthorsSection authors={publicAuthors} /> : null}
      </main>
    </>
  )
}
