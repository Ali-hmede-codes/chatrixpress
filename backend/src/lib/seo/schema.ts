/**
 * JSON-LD schema graph builders (docs/21 section 3). One `@graph` script per
 * public page, built from real visible content only. No engagement metrics,
 * ratings, reviews, or hidden facts.
 */

import { absoluteUrl, articlePath, getServerUrl } from '../urls'
import type {
  EffectiveSeo,
  SeoImage,
  SeoMediaLike,
  SiteSeoSettings,
} from './effective'
import { SEO_DESCRIPTION_MAX, TRENDING_HEADING, type ArticleSeoInput } from './effective'
import { collapseWhitespace, truncateText } from './text'

export type JsonLdValue = string | number | boolean | null | JsonLdValue[] | JsonLdNode
export type JsonLdNode = { [key: string]: JsonLdValue | undefined }

export type Crumb = { name: string; url: string }

export type JsonLdGraph = {
  '@context': 'https://schema.org'
  '@graph': JsonLdNode[]
}

export const SCHEMA_CONTEXT = 'https://schema.org'
export const AR_LANG = 'ar'

function trimBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '')
}

function ref(id: string): JsonLdNode {
  return { '@id': id }
}

export function organizationId(baseUrl: string): string {
  return `${trimBase(baseUrl)}/#organization`
}
export function websiteId(baseUrl: string): string {
  return `${trimBase(baseUrl)}/#website`
}
export function logoId(baseUrl: string): string {
  return `${trimBase(baseUrl)}/#logo`
}

/** Escape a JSON-LD string for safe inline `<script>` embedding. */
export function serializeJsonLd(graph: JsonLdGraph): string {
  return JSON.stringify(graph)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function toJsonLdGraph(nodes: Array<JsonLdNode | null | undefined>): JsonLdGraph {
  return {
    '@context': SCHEMA_CONTEXT,
    '@graph': nodes.filter((node): node is JsonLdNode => Boolean(node)),
  }
}

function mediaImageNode(
  media: SeoMediaLike | null | undefined,
  baseUrl: string,
  options: { id?: string; altFallback?: string } = {},
): JsonLdNode | null {
  if (!media) return null
  const url =
    typeof media.url === 'string' && media.url.trim()
      ? absoluteMedia(media.url, baseUrl)
      : null
  if (!url) return null
  const node: JsonLdNode = {
    '@type': 'ImageObject',
    url,
  }
  if (options.id) node['@id'] = options.id
  const width = Number(media.width ?? 0)
  const height = Number(media.height ?? 0)
  if (Number.isFinite(width) && width > 0) node.width = Math.round(width)
  if (Number.isFinite(height) && height > 0) node.height = Math.round(height)
  const caption =
    collapseWhitespace(media.alt) ||
    collapseWhitespace(media.caption) ||
    collapseWhitespace(options.altFallback)
  if (caption) node.caption = caption
  return node
}

function absoluteMedia(url: string, baseUrl: string): string | null {
  const trimmed = url.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  const relative = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${trimBase(baseUrl)}${relative}`
}

/** Site-wide NewsMediaOrganization node. Optional fields are omitted when empty. */
export function buildOrganizationNode(
  site: SiteSeoSettings,
  baseUrl: string,
): JsonLdNode {
  const base = trimBase(baseUrl)
  const node: JsonLdNode = {
    '@type': 'NewsMediaOrganization',
    '@id': organizationId(base),
    name: site.siteName,
    url: `${base}/`,
    description: site.siteDescription,
  }
  if (site.organizationName && site.organizationName !== site.siteName) {
    node.alternateName = site.organizationName
  }
  const logo = mediaImageNode(site.logo, base, { id: logoId(base), altFallback: site.siteName })
  if (logo) node.logo = logo
  if (site.organizationSameAs.length > 0) node.sameAs = [...site.organizationSameAs]
  if (site.publishingPrinciplesUrl) node.publishingPrinciples = site.publishingPrinciplesUrl
  if (site.correctionsPolicyUrl) node.correctionsPolicy = site.correctionsPolicyUrl
  if (site.mastheadUrl) node.masthead = site.mastheadUrl
  if (site.contactEmail) {
    node.contactPoint = [
      {
        '@type': 'ContactPoint',
        contactType: 'editorial',
        email: site.contactEmail,
      },
    ]
  }
  return node
}

/** Site-wide WebSite node; SearchAction included only while search flag is on. */
export function buildWebSiteNode(
  site: SiteSeoSettings,
  baseUrl: string,
  options: { searchEnabled?: boolean } = {},
): JsonLdNode {
  const base = trimBase(baseUrl)
  const node: JsonLdNode = {
    '@type': 'WebSite',
    '@id': websiteId(base),
    url: `${base}/`,
    name: site.siteName,
    description: site.siteDescription,
    inLanguage: AR_LANG,
    publisher: ref(organizationId(base)),
  }
  if (options.searchEnabled !== false) {
    node.potentialAction = {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${base}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    }
  }
  return node
}

export function buildBreadcrumbNode(
  canonicalUrl: string,
  crumbs: Crumb[],
): JsonLdNode | null {
  if (!crumbs.length) return null
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  }
}

function buildBaseWebPage(
  seo: EffectiveSeo,
  canonicalUrl: string,
  baseUrl: string,
  options: { type?: string; crumbs?: Crumb[]; datePublished?: string; dateModified?: string } = {},
): JsonLdNode {
  const node: JsonLdNode = {
    '@type': options.type ?? 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: seo.title,
    description: seo.description,
    isPartOf: ref(websiteId(baseUrl)),
    inLanguage: AR_LANG,
  }
  if (options.crumbs && options.crumbs.length > 0) {
    node.breadcrumb = ref(`${canonicalUrl}#breadcrumb`)
  }
  if (options.datePublished) node.datePublished = options.datePublished
  if (options.dateModified) node.dateModified = options.dateModified
  const image: SeoImage | null = seo.image
  if (image) {
    node.primaryImageOfPage = {
      '@type': 'ImageObject',
      url: image.url,
      ...(image.width ? { width: image.width } : {}),
      ...(image.height ? { height: image.height } : {}),
    }
  }
  return node
}

export type ArticleGraphInput = {
  article: ArticleSeoInput & { coverImage?: SeoMediaLike | string | number | null }
  seo: EffectiveSeo
  crumbs: Crumb[]
  authorUrl?: string | null
}

function buildArticleImages(
  article: ArticleGraphInput['article'],
  baseUrl: string,
): JsonLdNode[] {
  const media =
    typeof article.coverImage === 'object' && article.coverImage !== null
      ? (article.coverImage as SeoMediaLike)
      : null
  if (!media) return []
  const caption =
    collapseWhitespace(article.coverCaption) ||
    collapseWhitespace(media.alt) ||
    collapseWhitespace(media.caption)

  const variants: string[] = []
  const sizes = media.sizes ?? {}
  const has = (name: string) => Boolean(sizes[name]?.url)
  if (has('xlarge')) variants.push('xlarge')
  if (has('large')) variants.push('large')
  if (has('og')) variants.push('og')
  if (has('square')) variants.push('square')
  if (variants.length === 0) variants.push('original')

  const nodes: JsonLdNode[] = []
  const seen = new Set<string>()
  for (const variant of variants) {
    const size = variant === 'original' ? null : sizes[variant]
    const rawUrl = size?.url || media.url
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) continue
    const url = absoluteMedia(rawUrl, baseUrl)
    if (!url || seen.has(url)) continue
    seen.add(url)
    const node: JsonLdNode = { '@type': 'ImageObject', url }
    const width = Number(size?.width ?? media.width ?? 0)
    const height = Number(size?.height ?? media.height ?? 0)
    if (Number.isFinite(width) && width > 0) node.width = Math.round(width)
    if (Number.isFinite(height) && height > 0) node.height = Math.round(height)
    if (caption) node.caption = caption
    nodes.push(node)
  }
  return nodes
}

/** NewsArticle / AnalysisNewsArticle / OpinionNewsArticle node. */
export function buildArticleNode(
  input: ArticleGraphInput,
  baseUrl: string,
): JsonLdNode {
  const { article, seo } = input
  const canonical = seo.canonical ?? ''
  const node: JsonLdNode = {
    '@type': seo.schemaType,
    '@id': `${canonical}#article`,
    url: canonical,
    mainEntityOfPage: ref(`${canonical}#webpage`),
    isPartOf: ref(websiteId(baseUrl)),
    headline: collapseWhitespace(article.title) || seo.title,
    description: seo.description,
    publisher: ref(organizationId(baseUrl)),
    inLanguage: AR_LANG,
    isAccessibleForFree: true,
  }
  const images = buildArticleImages(article, baseUrl)
  if (images.length > 0) node.image = images
  if (seo.article?.publishedTime) node.datePublished = seo.article.publishedTime
  if (seo.article?.modifiedTime) node.dateModified = seo.article.modifiedTime
  const authorName = collapseWhitespace(article.authorName)
  if (authorName) {
    const person: JsonLdNode = { '@type': 'Person', name: authorName }
    if (input.authorUrl) person.url = input.authorUrl
    node.author = [person]
  }
  if (seo.article?.section) node.articleSection = seo.article.section
  if (seo.keywords.length > 0) node.keywords = seo.keywords.join(', ')
  return node
}

export type ListingItem = {
  url: string
  name: string
}

export function buildCollectionPageNode(
  seo: EffectiveSeo,
  baseUrl: string,
  options: { crumbs: Crumb[]; items: ListingItem[]; dateModified?: string },
): { page: JsonLdNode; itemList: JsonLdNode | null } {
  const canonical = seo.canonical ?? `${trimBase(baseUrl)}/`
  const page = buildBaseWebPage(seo, canonical, baseUrl, {
    type: 'CollectionPage',
    crumbs: options.crumbs,
    dateModified: options.dateModified,
  })
  const items = options.items.filter((item) => item && item.url && item.name)
  if (items.length === 0) return { page, itemList: null }

  const itemList: JsonLdNode = {
    '@type': 'ItemList',
    '@id': `${canonical}#itemlist`,
    numberOfItems: items.length,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: item.url,
      name: item.name,
    })),
  }
  page.mainEntity = ref(`${canonical}#itemlist`)
  return { page, itemList }
}

function siteNodes(
  site: SiteSeoSettings,
  baseUrl: string,
  options: { searchEnabled?: boolean },
): JsonLdNode[] {
  return [
    buildOrganizationNode(site, baseUrl),
    buildWebSiteNode(site, baseUrl, options),
  ]
}

/** Home graph: Organization, WebSite, WebPage. No breadcrumb, no ItemList. */
export function buildHomeGraph(
  seo: EffectiveSeo,
  site: SiteSeoSettings,
  baseUrl: string,
  options: { searchEnabled?: boolean } = {},
): JsonLdGraph {
  const canonical = seo.canonical ?? `${trimBase(baseUrl)}/`
  const page: JsonLdNode = {
    '@type': 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: seo.title,
    description: truncateText(seo.description, SEO_DESCRIPTION_MAX).text,
    isPartOf: ref(websiteId(baseUrl)),
    about: ref(organizationId(baseUrl)),
    inLanguage: AR_LANG,
  }
  return toJsonLdGraph([...siteNodes(site, baseUrl, options), page])
}

/** Article graph: Organization, WebSite, WebPage, NewsArticle subtype, BreadcrumbList. */
export function buildArticleGraph(
  input: ArticleGraphInput,
  site: SiteSeoSettings,
  baseUrl: string,
  options: { searchEnabled?: boolean } = {},
): JsonLdGraph {
  const { seo, crumbs } = input
  const canonical = seo.canonical ?? `${trimBase(baseUrl)}/`
  const page = buildBaseWebPage(seo, canonical, baseUrl, { crumbs })
  const article = buildArticleNode(input, baseUrl)
  const breadcrumb = buildBreadcrumbNode(canonical, crumbs)
  return toJsonLdGraph([...siteNodes(site, baseUrl, options), page, article, breadcrumb])
}

/** Category / tag / trending graph: CollectionPage + ItemList (when items) + Breadcrumb. */
export function buildCollectionGraph(
  seo: EffectiveSeo,
  site: SiteSeoSettings,
  baseUrl: string,
  options: {
    crumbs: Crumb[]
    items: ListingItem[]
    searchEnabled?: boolean
    dateModified?: string
  },
): JsonLdGraph {
  const { page, itemList } = buildCollectionPageNode(seo, baseUrl, {
    crumbs: options.crumbs,
    items: options.items,
    dateModified: options.dateModified,
  })
  const canonical = seo.canonical ?? `${trimBase(baseUrl)}/`
  const breadcrumb = buildBreadcrumbNode(canonical, options.crumbs)
  return toJsonLdGraph([
    ...siteNodes(site, baseUrl, { searchEnabled: options.searchEnabled }),
    page,
    itemList,
    breadcrumb,
  ])
}

/** Author profile page graph: ProfilePage + Person + works ItemList + breadcrumb. */
export function buildAuthorGraph(
  seo: EffectiveSeo,
  site: SiteSeoSettings,
  baseUrl: string,
  options: {
    crumbs: Crumb[]
    items: ListingItem[]
    person: {
      name: string
      imageUrl?: string | null
      jobTitle?: string | null
      description?: string | null
    }
    searchEnabled?: boolean
  },
): JsonLdGraph {
  const canonical = seo.canonical ?? `${trimBase(baseUrl)}/`
  const page = buildBaseWebPage(seo, canonical, baseUrl, {
    type: 'ProfilePage',
    crumbs: options.crumbs,
  })
  const personId = `${canonical}#person`
  const person: JsonLdNode = {
    '@type': 'Person',
    '@id': personId,
    name: options.person.name,
    url: canonical,
  }
  if (options.person.jobTitle) person.jobTitle = options.person.jobTitle
  if (options.person.description) person.description = options.person.description
  if (options.person.imageUrl) person.image = options.person.imageUrl
  page.mainEntity = ref(personId)
  page.about = ref(personId)

  const items = options.items.filter((item) => item && item.url && item.name)
  let itemList: JsonLdNode | null = null
  if (items.length > 0) {
    const itemListId = `${canonical}#itemlist`
    itemList = {
      '@type': 'ItemList',
      '@id': itemListId,
      numberOfItems: items.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: item.url,
        name: item.name,
      })),
    }
    page.hasPart = ref(itemListId)
  }

  const breadcrumb = buildBreadcrumbNode(canonical, options.crumbs)
  return toJsonLdGraph([
    ...siteNodes(site, baseUrl, { searchEnabled: options.searchEnabled }),
    page,
    person,
    itemList,
    breadcrumb,
  ])
}

/** Static page graph: Organization, WebSite, WebPage/AboutPage/ContactPage, Breadcrumb if visible. */
export function buildPageGraph(
  seo: EffectiveSeo,
  site: SiteSeoSettings,
  baseUrl: string,
  options: { crumbs?: Crumb[]; searchEnabled?: boolean } = {},
): JsonLdGraph {
  const canonical = seo.canonical ?? `${trimBase(baseUrl)}/`
  const page = buildBaseWebPage(seo, canonical, baseUrl, {
    type: seo.schemaType === 'WebPage' ? 'WebPage' : seo.schemaType,
    crumbs: options.crumbs,
  })
  const breadcrumb =
    options.crumbs && options.crumbs.length > 0
      ? buildBreadcrumbNode(canonical, options.crumbs)
      : null
  return toJsonLdGraph([
    ...siteNodes(site, baseUrl, { searchEnabled: options.searchEnabled }),
    page,
    breadcrumb,
  ])
}

/** Canonical absolute article URL list item for listing pages. */
export function listingItemFromArticle(
  article: {
    id: string | number
    slug?: string | null
    title?: string | null
  },
  baseUrl: string = getServerUrl(),
): ListingItem | null {
  if (!article || !article.title || !article.slug) return null
  return {
    url: absoluteUrl(
      articlePath({ id: article.id, slug: article.slug }),
      baseUrl,
    ),
    name: collapseWhitespace(article.title),
  }
}

export { TRENDING_HEADING }
