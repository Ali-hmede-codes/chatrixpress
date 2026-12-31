/**
 * Effective SEO values with automatic fallback chains (docs/21 section 2).
 * Single source of truth for titles, descriptions, canonicals, share images,
 * robots, and schema types. Every public route and the admin preview/checklist
 * consume these functions, so UI and output cannot disagree.
 */

import { lexicalToPlainText } from '../lexical'
import {
  AUTHORS_INDEX_PATH,
  absoluteUrl,
  authorPagePath,
  categoryPagePath,
  encodeSegment,
  getServerUrl,
  pagePath,
  tagPagePath,
  storiesPath,
  trendingPath,
  type CategoryLike,
  type MediaLike,
} from '../urls'
import {
  appendSiteName,
  collapseWhitespace,
  isArabicFriendlySlug,
  isLatinOnlySlug,
  isValidHttpsUrl,
  toIsoDate,
  truncateText,
} from './text'
import { parseSeoKeywords } from './keywords'

export const SEO_DESCRIPTION_MAX = 160
export const SEO_TITLE_SOFT_MAX = 65
export const SITE_NAME_FALLBACK = 'ChatrixPress'
export const SITE_DESCRIPTION_FALLBACK = 'موقع إخباري عربي'
export const TRENDING_HEADING = 'رائج الآن'
export const TRENDING_INTRO = 'أبرز الأخبار والموضوعات التي تستحق المتابعة الآن.'

export type MediaSizeLike = {
  url?: string | null
  width?: number | null
  height?: number | null
}

export type SeoMediaLike = MediaLike & {
  id?: string | number
  caption?: string | null
  sizes?: Record<string, MediaSizeLike | undefined> | null
}

export type SeoImage = {
  url: string
  width?: number
  height?: number
  alt?: string
}

export type SiteSeoSettings = {
  siteName: string
  siteDescription: string
  logo: SeoMediaLike | null
  defaultOgImage: SeoMediaLike | null
  organizationName: string
  organizationSameAs: string[]
  contactEmail: string | null
  publishingPrinciplesUrl: string | null
  correctionsPolicyUrl: string | null
  mastheadUrl: string | null
}

export type EffectiveSeo = {
  kind:
    | 'home'
    | 'article'
    | 'category'
    | 'tag'
    | 'trending'
    | 'stories'
    | 'page'
    | 'search'
    | 'author'
    | 'authors'
  title: string
  description: string
  canonical: string | null
  image: SeoImage | null
  ogType: 'website' | 'article'
  indexable: boolean
  robots: string
  keywords: string[]
  metaKeywords: string[]
  schemaType: SchemaTypeName
  siteName: string
  ogLocale: string | null
  article: {
    publishedTime?: string
    modifiedTime?: string
    section?: string
    tags: string[]
  } | null
}

export type SchemaTypeName =
  | 'NewsArticle'
  | 'AnalysisNewsArticle'
  | 'OpinionNewsArticle'
  | 'WebPage'
  | 'AboutPage'
  | 'ContactPage'
  | 'CollectionPage'
  | 'ProfilePage'

export type ArticleSeoInput = {
  id: string | number
  title?: string | null
  slug?: string | null
  excerpt?: string | null
  articleType?: string | null
  publishedAt?: string | number | Date | null
  updatedAt?: string | number | Date | null
  coverImage?: SeoMediaLike | string | number | null
  coverCaption?: string | null
  authorName?: string | null
  category?: (SeoMediaLike & { title?: string | null }) | string | number | null
  tags?: Array<{ title?: string | null } | string | number | null> | null
  meta?: {
    title?: string | null
    description?: string | null
    keywords?: string | null
    image?: SeoMediaLike | string | number | null
  } | null
}

export type CategorySeoInput = CategoryLike & {
  id?: string | number
  title?: string | null
  description?: string | null
  parent?: CategoryLike['parent']
  breadcrumbs?: Array<{ slug?: string; url?: string; label?: string }>
}

export type TagSeoInput = {
  title?: string | null
  slug: string
  description?: string | null
}

export type PageSeoInput = {
  id?: string | number
  title?: string | null
  slug: string
  layout?: Array<Record<string, unknown>> | null
  meta?: {
    title?: string | null
    description?: string | null
    keywords?: string | null
    image?: SeoMediaLike | string | number | null
  } | null
}

export type AuthorSeoInput = {
  id: string | number
  name?: string | null
  jobTitle?: string | null
  bio?: string | null
  avatar?: SeoMediaLike | string | number | null
}

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function asSeoMedia(value: unknown): SeoMediaLike | null {
  return isObjectRecord(value) ? (value as SeoMediaLike) : null
}

/** Normalize site-settings (or partial defaults) into typed SEO settings. */
export function resolveSiteSeoSettings(
  raw: Partial<Record<keyof SiteSeoSettings, unknown>> | null | undefined,
): SiteSeoSettings {
  const siteName =
    collapseWhitespace(raw?.siteName) || SITE_NAME_FALLBACK
  const siteDescription =
    collapseWhitespace(raw?.siteDescription) || SITE_DESCRIPTION_FALLBACK
  const sameAs = Array.isArray(raw?.organizationSameAs)
    ? (raw?.organizationSameAs as unknown[])
        .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
        .filter((entry): entry is string => Boolean(entry) && isValidHttpsUrl(entry))
    : []
  const httpsOrNull = (value: unknown): string | null => {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    return trimmed && isValidHttpsUrl(trimmed) ? trimmed : null
  }
  const contact =
    typeof raw?.contactEmail === 'string' && raw.contactEmail.trim()
      ? raw.contactEmail.trim()
      : null

  return {
    siteName,
    siteDescription,
    logo: asSeoMedia(raw?.logo),
    defaultOgImage: asSeoMedia(raw?.defaultOgImage),
    organizationName: collapseWhitespace(raw?.organizationName) || siteName,
    organizationSameAs: Array.from(new Set(sameAs)),
    contactEmail: contact,
    publishingPrinciplesUrl: httpsOrNull(raw?.publishingPrinciplesUrl),
    correctionsPolicyUrl: httpsOrNull(raw?.correctionsPolicyUrl),
    mastheadUrl: httpsOrNull(raw?.mastheadUrl),
  }
}

export type ResolveImageOptions = {
  size?: string
  altFallback?: string
  width?: number
  height?: number
}

/** Build a typed absolute image from a media doc and one preferred size. */
export function resolveMediaImage(
  media: SeoMediaLike | null | undefined,
  options: ResolveImageOptions = {},
  base: string = getServerUrl(),
): SeoImage | null {
  if (!media) return null
  const sizeName = options.size ?? 'og'
  const size = media.sizes?.[sizeName]
  const rawUrl = size?.url || media.url
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null
  const url = absoluteUrl(rawUrl.trim(), base)
  const width = Number(size?.width ?? options.width ?? media.width ?? 0)
  const height = Number(size?.height ?? options.height ?? media.height ?? 0)
  const alt =
    collapseWhitespace(media.alt) ||
    collapseWhitespace(media.caption) ||
    collapseWhitespace(options.altFallback) ||
    undefined
  const image: SeoImage = { url }
  if (Number.isFinite(width) && width > 0) image.width = Math.round(width)
  if (Number.isFinite(height) && height > 0) image.height = Math.round(height)
  if (alt) image.alt = alt
  return image
}

function firstMediaImage(
  candidates: Array<{ media: unknown; size?: string; altFallback?: string }>,
  base: string,
): SeoImage | null {
  for (const candidate of candidates) {
    const media = asSeoMedia(candidate.media)
    if (!media) continue
    const image = resolveMediaImage(
      media,
      { size: candidate.size ?? 'og', altFallback: candidate.altFallback },
      base,
    )
    if (image) return image
  }
  return null
}

export function mapArticleSchemaType(articleType: unknown): SchemaTypeName {
  switch (articleType) {
    case 'analysis':
      return 'AnalysisNewsArticle'
    case 'opinion':
      return 'OpinionNewsArticle'
    default:
      return 'NewsArticle'
  }
}

export function articleTypeLabel(articleType: unknown): string | null {
  switch (articleType) {
    case 'analysis':
      return 'تحليل'
    case 'opinion':
      return 'رأي'
    case 'interview':
      return 'مقابلة'
    default:
      return null
  }
}

export function inferPageSchemaType(slug: unknown): SchemaTypeName {
  const value = String(slug ?? '').trim().toLowerCase()
  if (value === 'contact') return 'ContactPage'
  if (value === 'about') return 'AboutPage'
  return 'WebPage'
}

export function plainTextFromPageLayout(
  layout: Array<Record<string, unknown>> | null | undefined,
): string {
  if (!Array.isArray(layout)) return ''
  const parts: string[] = []
  for (const block of layout) {
    if (!isObjectRecord(block)) continue
    if (block.blockType === 'content' && block.content) {
      parts.push(lexicalToPlainText(block.content))
    } else if (block.blockType === 'media') {
      const media = asSeoMedia(block.media)
      if (media?.caption) parts.push(collapseWhitespace(media.caption))
      if (typeof block.caption === 'string') parts.push(collapseWhitespace(block.caption))
    }
  }
  return collapseWhitespace(parts.join(' '))
}

export function firstMediaBlockImage(
  layout: Array<Record<string, unknown>> | null | undefined,
  base: string = getServerUrl(),
): SeoImage | null {
  if (!Array.isArray(layout)) return null
  for (const block of layout) {
    if (!isObjectRecord(block) || block.blockType !== 'media') continue
    const image = resolveMediaImage(
      asSeoMedia(block.media),
      {
        size: 'og',
        altFallback:
          typeof block.caption === 'string' ? block.caption : undefined,
      },
      base,
    )
    if (image) return image
  }
  return null
}

function findCoverMedia(article: ArticleSeoInput): SeoMediaLike | null {
  return asSeoMedia(article.coverImage)
}

function resolvedCategoryName(category: ArticleSeoInput['category']): string {
  if (isObjectRecord(category) && typeof category.title === 'string') {
    return collapseWhitespace(category.title)
  }
  return ''
}

function articleKeywords(tags: ArticleSeoInput['tags']): string[] {
  if (!Array.isArray(tags)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const tag of tags) {
    const title = isObjectRecord(tag) ? collapseWhitespace(tag.title) : ''
    if (!title || seen.has(title)) continue
    seen.add(title)
    out.push(title)
  }
  return out
}

function makeBase(
  kind: EffectiveSeo['kind'],
  site: SiteSeoSettings,
  values: Omit<EffectiveSeo, 'kind' | 'siteName' | 'ogLocale' | 'metaKeywords'> & {
    metaKeywords?: string[]
  },
  ogLocale: string | null,
): EffectiveSeo {
  return {
    ...values,
    kind,
    siteName: site.siteName,
    ogLocale,
    metaKeywords: values.metaKeywords ?? [],
  }
}

export const DEFAULT_OG_LOCALE: string | null = null

export function getHomepageSeo(
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: { baseUrl?: string; ogLocale?: string | null } = {},
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  return makeBase(
    'home',
    site,
    {
      title: site.siteName,
      description: truncateText(site.siteDescription, SEO_DESCRIPTION_MAX).text,
      canonical: absoluteUrl('/', base),
      image: resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: site.siteName }, base),
      ogType: 'website',
      indexable: true,
      robots: 'index, follow',
      keywords: [],
      schemaType: 'WebPage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getArticleSeo(
  article: ArticleSeoInput,
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: { baseUrl?: string; ogLocale?: string | null } = {},
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const meta = isObjectRecord(article.meta) ? article.meta : {}

  const baseTitle =
    (typeof meta.title === 'string' && collapseWhitespace(meta.title)) ||
    collapseWhitespace(article.title) ||
    site.siteName
  const title = appendSiteName(baseTitle, site.siteName, SEO_TITLE_SOFT_MAX)

  const descriptionSource =
    (typeof meta.description === 'string' && collapseWhitespace(meta.description)) ||
    collapseWhitespace(article.excerpt) ||
    site.siteDescription
  const description = truncateText(descriptionSource, SEO_DESCRIPTION_MAX).text

  const cover = findCoverMedia(article)
  const image = firstMediaImage(
    [
      { media: meta.image, size: 'og', altFallback: collapseWhitespace(article.title) },
      { media: cover, size: 'og', altFallback: collapseWhitespace(article.title) },
      { media: site.defaultOgImage, size: 'og', altFallback: site.siteName },
    ],
    base,
  )

  const keywords = articleKeywords(article.tags)
  const metaKeywords = parseSeoKeywords(meta.keywords)
  const section = resolvedCategoryName(article.category)
  const slug = typeof article.slug === 'string' ? article.slug : ''
  const canonicalPath = slug
    ? `/article/${encodeSegment(article.id)}/${encodeSegment(slug)}`
    : `/article/${encodeSegment(article.id)}`

  return makeBase(
    'article',
    site,
    {
      title,
      description,
      canonical: absoluteUrl(canonicalPath, base),
      image,
      ogType: 'article',
      indexable: true,
      robots: 'index, follow',
      keywords,
      metaKeywords: metaKeywords.length > 0 ? metaKeywords : keywords,
      schemaType: mapArticleSchemaType(article.articleType),
      article: {
        publishedTime: toIsoDate(article.publishedAt),
        modifiedTime: toIsoDate(article.updatedAt),
        section: section || undefined,
        tags: keywords,
      },
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function categorySeoDescription(name: string, siteName: string): string {
  const cleanName = collapseWhitespace(name) || 'التصنيف'
  return siteName
    ? `أحدث المقالات والأخبار حول ${cleanName} في ${siteName}.`
    : `أحدث المقالات والأخبار حول ${cleanName}.`
}

export function getCategorySeo(
  category: CategorySeoInput,
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: {
    page?: number
    allCategories?: CategoryLike[]
    baseUrl?: string
    ogLocale?: string | null
  } = {},
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const name = collapseWhitespace(category.title) || collapseWhitespace(category.slug) || 'التصنيف'
  const pageSuffix = page > 1 ? ` - صفحة ${page}` : ''
  const title = site.siteName ? `${name} - ${site.siteName}${pageSuffix}` : `${name}${pageSuffix}`
  const description = truncateText(
    collapseWhitespace(category.description) || categorySeoDescription(name, site.siteName),
    SEO_DESCRIPTION_MAX,
  ).text
  const canonical = absoluteUrl(categoryPagePath(category, page, options.allCategories ?? []), base)
  const image = resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: name }, base)

  return makeBase(
    'category',
    site,
    {
      title,
      description,
      canonical,
      image,
      ogType: 'website',
      indexable: true,
      robots: 'index, follow',
      keywords: [],
      schemaType: 'CollectionPage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getTagSeo(
  tag: TagSeoInput,
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: {
    page?: number
    indexable: boolean
    baseUrl?: string
    ogLocale?: string | null
  },
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const name = collapseWhitespace(tag.title) || collapseWhitespace(tag.slug) || 'وسم'
  const pageSuffix = page > 1 ? ` - صفحة ${page}` : ''
  const title = site.siteName ? `${name} - ${site.siteName}${pageSuffix}` : `${name}${pageSuffix}`
  const description = truncateText(
    collapseWhitespace(tag.description) || categorySeoDescription(name, site.siteName),
    SEO_DESCRIPTION_MAX,
  ).text
  const canonical = absoluteUrl(tagPagePath(tag.slug, page), base)
  const image = resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: name }, base)
  const indexable = Boolean(options.indexable)

  return makeBase(
    'tag',
    site,
    {
      title,
      description,
      canonical,
      image,
      ogType: 'website',
      indexable,
      robots: indexable ? 'index, follow' : 'noindex, follow',
      keywords: [],
      schemaType: 'CollectionPage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getTrendingSeo(
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: {
    page?: number
    hasItems: boolean
    baseUrl?: string
    ogLocale?: string | null
  },
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const pageSuffix = page > 1 ? ` - صفحة ${page}` : ''
  const title = `${TRENDING_HEADING} - ${site.siteName}${pageSuffix}`
  const indexable = Boolean(options.hasItems)
  const image = resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: TRENDING_HEADING }, base)

  return makeBase(
    'trending',
    site,
    {
      title,
      description: TRENDING_INTRO,
      canonical: absoluteUrl(trendingPath(page), base),
      image,
      ogType: 'website',
      indexable,
      robots: indexable ? 'index, follow' : 'noindex, follow',
      keywords: [],
      schemaType: 'CollectionPage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getStoriesSeo(
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: {
    page: number
    title: string
    description: string
    hasItems: boolean
    baseUrl?: string
    ogLocale?: string | null
  },
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const pageSuffix = options.page > 1 ? ` - صفحة ${options.page}` : ''
  return makeBase(
    'stories',
    site,
    {
      title: `${options.title} - ${site.siteName}${pageSuffix}`,
      description: options.description,
      canonical: absoluteUrl(storiesPath(options.page), base),
      image: resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: options.title }, base),
      ogType: 'website',
      indexable: options.hasItems,
      robots: options.hasItems ? 'index, follow' : 'noindex, follow',
      keywords: [],
      schemaType: 'CollectionPage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getAuthorSeo(
  author: AuthorSeoInput,
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: {
    page?: number
    baseUrl?: string
    ogLocale?: string | null
  } = {},
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const name = collapseWhitespace(author.name) || 'كاتب'
  const pageSuffix = page > 1 ? ` - صفحة ${page}` : ''
  const title = `${name} - ${site.siteName}${pageSuffix}`
  const description = truncateText(
    collapseWhitespace(author.bio) ||
      collapseWhitespace(author.jobTitle) ||
      `مقالات الكاتب ${name} في ${site.siteName}.`,
    SEO_DESCRIPTION_MAX,
  ).text
  const canonical = absoluteUrl(
    authorPagePath({ id: author.id, name }, page),
    base,
  )
  const image =
    resolveMediaImage(asSeoMedia(author.avatar), {
      size: 'og',
      altFallback: `صورة ${name}`,
    }, base) ??
    resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: name }, base)

  return makeBase(
    'author',
    site,
    {
      title,
      description,
      canonical,
      image,
      ogType: 'website',
      indexable: true,
      robots: 'index, follow',
      keywords: [],
      schemaType: 'ProfilePage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getAuthorsIndexSeo(
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: {
    hasAuthors: boolean
    baseUrl?: string
    ogLocale?: string | null
  },
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const indexable = Boolean(options.hasAuthors)
  return makeBase(
    'authors',
    site,
    {
      title: `الكتّاب - ${site.siteName}`,
      description: truncateText(
        `تعرّف على كتّاب ${site.siteName} وتصفح مقالاتهم وأعمالهم.`,
        SEO_DESCRIPTION_MAX,
      ).text,
      canonical: absoluteUrl(AUTHORS_INDEX_PATH, base),
      image: resolveMediaImage(
        site.defaultOgImage,
        { size: 'og', altFallback: 'الكتّاب' },
        base,
      ),
      ogType: 'website',
      indexable,
      robots: indexable ? 'index, follow' : 'noindex, follow',
      keywords: [],
      schemaType: 'CollectionPage',
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getPageSeo(
  page: PageSeoInput,
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
  options: { baseUrl?: string; ogLocale?: string | null } = {},
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  const base = options.baseUrl ?? getServerUrl()
  const meta = isObjectRecord(page.meta) ? page.meta : {}
  const pageTitle = collapseWhitespace(page.title) || collapseWhitespace(page.slug) || site.siteName

  const metaTitle = typeof meta.title === 'string' ? collapseWhitespace(meta.title) : ''
  const title = metaTitle
    ? appendSiteName(metaTitle, site.siteName, SEO_TITLE_SOFT_MAX)
    : site.siteName
      ? `${pageTitle} - ${site.siteName}`
      : pageTitle

  const bodyText = plainTextFromPageLayout(page.layout)
  const descriptionSource =
    (typeof meta.description === 'string' && collapseWhitespace(meta.description)) ||
    bodyText ||
    site.siteDescription
  const description = truncateText(descriptionSource, SEO_DESCRIPTION_MAX).text

  const image =
    resolveMediaImage(asSeoMedia(meta.image), { size: 'og', altFallback: pageTitle }, base) ??
    firstMediaBlockImage(page.layout, base) ??
    resolveMediaImage(site.defaultOgImage, { size: 'og', altFallback: pageTitle }, base)
  const canonical = absoluteUrl(pagePath(page), base)

  return makeBase(
    'page',
    site,
    {
      title,
      description,
      canonical,
      image,
      ogType: 'website',
      indexable: true,
      robots: 'index, follow',
      keywords: [],
      metaKeywords: parseSeoKeywords(meta.keywords),
      schemaType: inferPageSchemaType(page.slug),
      article: null,
    },
    options.ogLocale ?? DEFAULT_OG_LOCALE,
  )
}

export function getSearchSeo(
  siteInput: SiteSeoSettings | Partial<Record<keyof SiteSeoSettings, unknown>>,
): EffectiveSeo {
  const site = resolveSiteSeoSettings(siteInput as Partial<Record<keyof SiteSeoSettings, unknown>>)
  return makeBase(
    'search',
    site,
    {
      title: `البحث - ${site.siteName}`,
      description: 'ابحث في أرشيف المقالات.',
      canonical: null,
      image: null,
      ogType: 'website',
      indexable: false,
      robots: 'noindex, follow',
      keywords: [],
      schemaType: 'WebPage',
      article: null,
    },
    null,
  )
}

/** Small helper for admin checklist: does the article slug look Arabic-first? */
export function slugAudit(slug: unknown): {
  ok: boolean
  level: 'ok' | 'warning'
  message: string
} {
  const value = typeof slug === 'string' ? slug.trim() : ''
  if (!value) {
    return { ok: false, level: 'warning', message: 'الرابط المختصر فارغ؛ سيُنشأ تلقائيًا من العنوان.' }
  }
  if (isArabicFriendlySlug(value)) return { ok: true, level: 'ok', message: 'الرابط المختصر عربي.' }
  if (isLatinOnlySlug(value)) {
    return { ok: false, level: 'warning', message: 'الرابط المختصر لاتيني فقط؛ يُفضّل رابط عربي.' }
  }
  return { ok: true, level: 'ok', message: 'الرابط المختصر صالح.' }
}
