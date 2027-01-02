import type { Metadata } from 'next'
import { cache, Fragment } from 'react'

import { ArticleCard } from '@/components/ArticleCard'
import { AuthorsSection } from '@/components/AuthorsSection'
import { EmptyState } from '@/components/EmptyState'
import { HomeMotion } from '@/components/HomeMotion'
import { SectionDots } from '@/components/SectionDots'
import { JsonLd } from '@/components/JsonLd'
import { LeadStory } from '@/components/LeadStory'
import { NewsTicker } from '@/components/NewsTicker'
import { NewsTickerBar } from '@/components/NewsTickerBar'
import { SectionHeader } from '@/components/SectionHeader'
import { StoryList } from '@/components/StoryList'
import { AdSlot } from '@/features/ads/components/AdSlot'
import type { AdPositionKey } from '@/features/ads/lib/positions'
import { getAdSlots } from '@/features/ads/lib/server'
import { HomepageSectionDesign } from '@/features/homepage-sections/components/SectionDesign'
import { SectionViews } from '@/features/homepage-sections/components/SectionViews'
import {
  homepageColumnsPoolSize,
  leadingBreakingCount,
  middleArticleCount,
  selectSideColumns,
} from '@/features/homepage-top/columns'
import { HomepageTopLeadList } from '@/features/homepage-top/LeadListCards'
import { HomepageTopThreeColumns } from '@/features/homepage-top/ThreeColumns'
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
import { NewsBriefSection } from '@/features/news-brief/components/NewsBriefSection'
import { resolveBriefPosition, type BriefPosition } from '@/features/news-brief/lib/brief'
import { getPublicBrief } from '@/features/news-brief/lib/server'
import { normalizeQuickNewsItems } from '@/features/quick-news/lib'
import {
  normalizeHomepageTickerSource,
  tickerSourceVisibility,
} from '@/features/quick-news/sources'
import { readTickerSettings, selectTickerEntries } from '@/features/quick-news/ticker'
import { TrendingSection } from '@/features/trending/components/TrendingSection'
import { StoriesSection } from '@/features/stories/components/StoriesSection'
import { getHomeStories } from '@/features/stories/lib/server'
import { getTrendingLists } from '@/features/trending/lib/server'
import { selectHomepageTrending } from '@/features/trending/lib/trending'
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
  /** The admin's own heading, or the category's name. */
  title: string
  /** Only articles whose type is «رأي». */
  opinionOnly: boolean
}

type PublishedArticlesResult = Awaited<ReturnType<typeof findPublishedArticles>>

function emptyArticleResult(): PublishedArticlesResult {
  return { docs: [], totalDocs: 0, totalPages: 0, page: 1 }
}

/**
 * Newest articles of a category and its descendants. Request-memoized because
 * the same subcategory can appear in several sections.
 */
const findCategoryArticles = cache(
  async (categoryId: string | number, limit: number, opinionOnly = false): Promise<AnyDoc[]> => {
    const ids = getCategoryAndDescendantIds(categoryId, await getAllCategories())
    const res = await findPublishedArticles({
      where: {
        category: { in: ids },
        ...(opinionOnly ? { articleType: { equals: 'opinion' } } : {}),
      },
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
        findCategoryArticles(section.node.id, section.articleCount, section.opinionOnly),
        Promise.all(
          visibleSubcategories.map(
            async (child): Promise<HomepageSectionSubcategory> => ({
              category: sectionCategory(child, allCategories),
              articles: await findCategoryArticles(child.id, section.articleCount, section.opinionOnly),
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
        title: section.title,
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

/** The default section design: a grid of article cards. */
function CardsSection({
  section,
  allCategories,
  timeZone,
}: {
  section: HomepageSectionData
  allCategories: CategoryNode[]
  timeZone?: string
}) {
  const headingId = `${section.id}-heading`
  return (
    <section
      className="section-block"
      data-section-layout={section.layout}
      aria-labelledby={headingId}
    >
      <SectionHeader
        id={headingId}
        title={section.title}
        titleHref={section.category.href}
        href={section.category.href}
      />
      <SectionViews
        section={section}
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
}

export default async function HomePage() {
  const [
    flags,
    ctx,
    homepage,
    allCategories,
    publicAuthors,
    quickBreakingGlobal,
    ads,
    publicBrief,
  ] = await Promise.all([
    getFeatureFlags(),
    getSiteContext(),
    findGlobalDoc('homepage', 0),
    getAllCategories(),
    listPublicAuthors(4),
    // Depth 1 brings the image or video of each headline.
    findGlobalDoc('breaking-news', 1),
    getAdSlots(),
    getPublicBrief(),
  ])

  const now = new Date()
  const site = ctx.site
  const seo = getHomepageSeo(site, { baseUrl: ctx.baseUrl, ogLocale: ctx.ogLocale })
  const graph = buildHomeGraph(seo, site, ctx.baseUrl, { searchEnabled: flags.search })
  const topLayout = normalizeHomepageTopLayout(homepage?.topLayout)

  const breakingEnabled = flags.breaking && homepage?.showBreaking !== false
  const trendingEnabled = flags.trending && homepage?.showTrending !== false
  const topBarSource = normalizeHomepageTickerSource(homepage?.topBarSource)
  const tickerSource = normalizeHomepageTickerSource(homepage?.tickerSource)
  const topBarVisibility = tickerSourceVisibility(topBarSource)
  const railVisibility = tickerSourceVisibility(tickerSource)
  const tickerSettings = readTickerSettings(homepage)

  // ---- Category sections ---------------------------------------------------
  const rawSections: AnyDoc[] = Array.isArray(homepage?.sections) ? homepage.sections : []
  const sectionDefs: HomepageSectionDef[] = []
  for (const raw of rawSections.slice(0, MAX_SECTIONS)) {
    if (raw?.visible === false) continue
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
      title: (typeof raw?.title === 'string' && raw.title.trim()) || categoryTitle,
      opinionOnly: layout === 'opinion' && raw?.opinionOnly === true,
    })
  }
  const sectionsPromise = loadHomepageSections(sectionDefs, allCategories)

  // ---- Shared reads: latest, breaking, trending and sections ---------------
  const [latestRes, breakingRes, trending, stories, sections] =
    await Promise.all([
      findPublishedArticles({
        // The «على مدار الساعة» list may need more articles than the rest of the top.
        limit: Math.max(
          LATEST_LIMIT,
          topLayout === 'threeColumns'
            ? homepageColumnsPoolSize(tickerSettings.limit)
            : tickerSettings.limit,
        ),
        depth: 2,
      }),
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
      trendingEnabled
        ? getTrendingLists(now)
        : Promise.resolve({ manual: [], automatic: [] }),
      flags.stories && homepage?.showStories !== false
        ? getHomeStories(now)
        : Promise.resolve([]),
      sectionsPromise,
    ])
  const latest = latestRes.docs.slice(0, LATEST_LIMIT)
  const breaking: AnyDoc[] = breakingRes.docs
  const breakingIds = breaking.map((article) => article.id)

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
  const topBarArticles = topBarVisibility.showArticles ? tickerItems : []
  const topBarBreakingIds = topBarVisibility.showArticles ? breakingIds : []
  const topBarManualItems = topBarVisibility.showBreaking ? activeManualBreaking : []
  const railHeadlines = railVisibility.showBreaking ? activeManualBreaking : []
  const railArticles = mergeTickerStories(latestRes.docs, breaking)
  const railEntries = tickerSettings.enabled
    ? selectTickerEntries({
        headlines: railHeadlines,
        articles: railVisibility.showArticles ? railArticles : [],
        breakingIds,
        order: tickerSettings.order,
        limit: tickerSettings.limit,
      })
    : []

  // ---- Three-column top: main + على مدار الساعة between two side columns ----
  const columns =
    topLayout === 'threeColumns' && main
      ? buildColumns(
          main,
          railArticles.filter((article) => String(article.id) !== String(main.id)),
        )
      : null

  function buildColumns(lead: AnyDoc, articles: AnyDoc[]) {
    const { limit, order, enabled } = tickerSettings
    // Headlines make the middle longer, so it takes fewer of the articles.
    const articleCount = middleArticleCount(
      articles.length,
      limit,
      enabled ? Math.min(railHeadlines.length, limit) : 0,
    )
    const clock = enabled
      ? selectTickerEntries({
          headlines: railHeadlines,
          articles: railVisibility.showArticles ? articles : [],
          breakingIds,
          order,
          limit: Math.min(limit, railHeadlines.length + articleCount),
        })
      : []
    // Without the box, the middle column continues with the newest articles.
    const entries =
      clock.length > 0
        ? clock
        : selectTickerEntries({
            headlines: [],
            articles,
            breakingIds,
            order: 'newestFirst',
            limit: articleCount,
          })
    const middleArticles = entries.flatMap((entry) =>
      entry.kind === 'article' ? [entry.article] : [],
    )
    return {
      main: lead,
      entries,
      title: clock.length > 0 ? tickerSettings.title : null,
      middleArticles,
      ...selectSideColumns(
        articles,
        middleArticles.map((article) => article.id),
        entries.length,
        clock.length > 0 ? leadingBreakingCount(entries) : 0,
      ),
    }
  }

  // ---- Combined top design: main + أخبار أخرى + four cards ------------------
  const topArticles = selectHomepageTopArticles(
    main,
    secondary,
    latest,
    TOP_LEAD_LIMIT,
  )

  // ---- Trending (manual and automatic; never views/likes) ------------------
  const storiesAbove = columns
    ? [columns.main, ...columns.middleArticles, ...columns.first, ...columns.second]
    : topLayout === 'leadListCards'
      ? topArticles
      : [...(main ? [main] : []), ...secondary]
  const trendingItems = selectHomepageTrending<AnyDoc>({
    ...trending,
    shownIds: storiesAbove.map((article) => article.id),
  })

  const timeZone = undefined
  const newsTicker =
    railEntries.length > 0 ? (
      <NewsTicker
        entries={railEntries}
        settings={tickerSettings}
        timeZone={timeZone}
      />
    ) : null

  // ---- News brief, in the place chosen by the admin -------------------------
  const shownSections = (main ? sections : []).filter((section) => section.articles.length > 0)
  const brief = flags.breaking ? publicBrief : null
  const briefPosition = brief
    ? resolveBriefPosition(
        brief.settings,
        shownSections.map((section) => section.node.id),
      )
    : null
  const briefAt = (position: BriefPosition) =>
    brief && briefPosition === position ? (
      <NewsBriefSection brief={brief} now={now} timeZone={timeZone} />
    ) : null

  // ---- Category sections, with ads after the first and the third -----------
  const adsLeft: AdPositionKey[] = ['home_sections_1', 'home_sections_2']
  let briefShown = false
  const sectionBlocks = shownSections.map((section, index) => {
    const adHere = index === 0 || index === 2 ? adsLeft.shift() : undefined
    // A category can have two sections; the brief follows the first.
    const briefHere =
      !briefShown && String(section.node.id) === brief?.settings.afterCategory
        ? briefAt('afterSection')
        : null
    if (briefHere) briefShown = true
    return (
      <Fragment key={section.view.id}>
        {section.layout === 'cards' ? (
          <CardsSection
            section={section.view}
            allCategories={allCategories}
            timeZone={timeZone}
          />
        ) : (
          <HomepageSectionDesign section={section.view} timeZone={timeZone} />
        )}
        {briefHere}
        {adHere ? <AdSlot slots={ads} position={adHere} /> : null}
      </Fragment>
    )
  })

  return (
    <>
      <JsonLd graph={graph} />
      <main id="main" tabIndex={-1} className="site-container home-page">
        <h1 className="sr-only">{site.siteName}</h1>
        <AdSlot slots={ads} position="home_top" />

        {homepage?.topBarEnabled !== false ? (
          <NewsTickerBar
            articles={topBarArticles}
            breakingIds={topBarBreakingIds}
            headlines={topBarManualItems}
            timeZone={timeZone}
            label={
              topBarManualItems.every((item) => item.breaking)
                ? topBarVisibility.topBarLabel
                : 'آخر الأخبار'
            }
          />
        ) : null}

        <StoriesSection stories={stories} />

        {briefAt('top')}

        {main ? (
          columns ? (
            <HomepageTopThreeColumns
              main={columns.main}
              entries={columns.entries}
              title={columns.title}
              showTime={tickerSettings.showTime}
              highlightBreaking={tickerSettings.highlightBreaking}
              first={columns.first}
              second={columns.second}
              shareBase={flags.shareButtons ? ctx.baseUrl : null}
              showReadingTime={flags.readingTime}
              timeZone={timeZone}
            />
          ) : topLayout === 'leadListCards' ? (
            <div
              className={`home-top-shell${newsTicker ? '' : ' home-top-shell-single'}`}
            >
              <HomepageTopLeadList articles={topArticles} timeZone={timeZone} />
              {newsTicker ? (
                <aside className="home-top-shell-side" aria-label="آخر الأخبار">
                  {newsTicker}
                </aside>
              ) : null}
            </div>
          ) : (
            <section
              className={`home-top${
                newsTicker ? '' : ' home-top-single'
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
              {newsTicker ? (
                <aside className="home-top-side" aria-label="آخر الأخبار">
                  {newsTicker}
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

        {briefAt('afterTop')}
        <AdSlot slots={ads} position="home_after_top" />

        <TrendingSection
          items={trendingItems}
          showMoreHref={flags.trendingPage ? '/trending' : null}
          timeZone={timeZone}
        />

        {briefAt('afterTrending')}
        {sectionBlocks}
        {/* Fewer sections than usual: the remaining ads still appear. */}
        {adsLeft.map((position) => (
          <AdSlot key={position} slots={ads} position={position} />
        ))}
        {briefAt('bottom')}
        <AdSlot slots={ads} position="home_bottom" />

        {publicAuthors.length > 0 ? <AuthorsSection authors={publicAuthors} /> : null}
      </main>
      <SectionDots />
      <HomeMotion />
    </>
  )
}
