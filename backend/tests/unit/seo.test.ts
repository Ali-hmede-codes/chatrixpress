import { describe, expect, it } from 'vitest'

import {
  appendSiteName,
  auditArticle,
  buildArticleGraph,
  buildCollectionGraph,
  buildHomeGraph,
  buildMetadata,
  buildPageGraph,
  getArticleSeo,
  getCategorySeo,
  getHomepageSeo,
  getPageSeo,
  getSearchSeo,
  getTagSeo,
  getTrendingSeo,
  isArabicFriendlySlug,
  mapArticleSchemaType,
  resolveSiteSeoSettings,
  serializeJsonLd,
  textLength,
  truncateText,
  type SiteSeoSettings,
} from '../../src/lib/seo'

const BASE = 'https://example.com'

const site: SiteSeoSettings = resolveSiteSeoSettings({
  siteName: 'أخبار المثال',
  siteDescription: 'موقع إخباري عربي يغطي الأخبار المحلية والعالمية',
  organizationName: 'شركة المثال للإعلام',
  organizationSameAs: ['https://x.com/example', 'javascript:alert(1)', ''],
  contactEmail: 'news@example.com',
  publishingPrinciplesUrl: 'https://example.com/principles',
  correctionsPolicyUrl: 'http://insecure.example/corrections',
  mastheadUrl: 'https://example.com/masthead',
  logo: { url: '/api/media/file/logo.png', width: 512, height: 512, alt: 'شعار' },
  defaultOgImage: {
    url: '/api/media/file/default.jpg',
    width: 1200,
    height: 630,
    alt: 'افتراضية',
    sizes: { og: { url: '/api/media/file/default-og.jpg', width: 1200, height: 630 } },
  },
})

describe('resolveSiteSeoSettings', () => {
  it('keeps https-only optional URLs and valid sameAs', () => {
    expect(site.organizationSameAs).toEqual(['https://x.com/example'])
    expect(site.publishingPrinciplesUrl).toBe('https://example.com/principles')
    expect(site.correctionsPolicyUrl).toBeNull()
    expect(site.mastheadUrl).toBe('https://example.com/masthead')
    expect(site.organizationName).toBe('شركة المثال للإعلام')
  })

  it('applies safe fallbacks', () => {
    const fallback = resolveSiteSeoSettings(null)
    expect(fallback.siteName).toBeTruthy()
    expect(fallback.siteDescription).toBeTruthy()
    expect(fallback.organizationName).toBe(fallback.siteName)
    expect(fallback.contactEmail).toBeNull()
  })
})

describe('text helpers', () => {
  it('truncates at word boundary within 160 graphemes and appends ellipsis', () => {
    const long = Array.from({ length: 60 }, (_, i) => `كلمة${i}`).join(' ')
    const res = truncateText(long, 160)
    expect(res.truncated).toBe(true)
    expect(res.text.endsWith('…')).toBe(true)
    expect(textLength(res.text)).toBeLessThanOrEqual(160)
    // no partial word survives before the ellipsis
    expect(res.text.slice(0, -1).split(' ').every((w) => /^كلمة\d+$/.test(w))).toBe(true)
  })

  it('keeps short text untouched and grapheme clusters intact', () => {
    expect(truncateText('نص قصير', 160)).toEqual({ text: 'نص قصير', truncated: false })
    // A single long word with diacritics is cut by grapheme, not code point.
    const word = 'مُدَرِّس'.repeat(40)
    const res = truncateText(word, 10)
    expect(textLength(res.text)).toBeLessThanOrEqual(10)
    expect(res.text.endsWith('…')).toBe(true)
  })

  it('appends site name only when the combined title fits 65 graphemes', () => {
    expect(appendSiteName('عنوان قصير', 'أخبار المثال')).toBe('عنوان قصير | أخبار المثال')
    const longTitle = 'ع'.repeat(60)
    expect(appendSiteName(longTitle, 'أخبار المثال')).toBe(longTitle)
  })

  it('detects Arabic-friendly slugs', () => {
    expect(isArabicFriendlySlug('أخبار-الاقتصاد')).toBe(true)
    expect(isArabicFriendlySlug('news')).toBe(false)
    expect(isArabicFriendlySlug('economy-news')).toBe(false)
    expect(isArabicFriendlySlug('')).toBe(false)
  })
})

describe('effective SEO', () => {
  it('home uses site name/description, canonical root and default OG', () => {
    const seo = getHomepageSeo(site, { baseUrl: BASE })
    expect(seo.title).toBe('أخبار المثال')
    expect(seo.canonical).toBe('https://example.com/')
    expect(seo.image?.url).toBe('https://example.com/api/media/file/default-og.jpg')
    expect(seo.robots).toBe('index, follow')
    expect(seo.schemaType).toBe('WebPage')
  })

  it('article falls back automatically and encodes Arabic slug once', () => {
    const seo = getArticleSeo(
      {
        id: 12,
        title: 'خبر عاجل',
        slug: 'خبر-عاجل',
        excerpt: 'ملخص الخبر العاجل الذي يشرح ما حدث بالتفصيل للقراء.',
        articleType: 'analysis',
        publishedAt: '2026-12-18T10:15:00.000Z',
        updatedAt: '2026-12-18T12:30:00.000Z',
        authorName: 'سارة',
        category: { title: 'سياسة' },
        tags: [{ title: 'اقتصاد' }, { title: 'سياسة' }, { title: 'اقتصاد' }, 55],
        coverImage: {
          url: '/api/media/file/cover.jpg',
          alt: 'صورة الخبر',
          width: 1600,
          height: 900,
          sizes: { og: { url: '/api/media/file/cover-og.jpg', width: 1200, height: 630 } },
        },
      },
      site,
      { baseUrl: BASE },
    )
    expect(seo.title).toBe('خبر عاجل | أخبار المثال')
    expect(seo.canonical).toBe(
      `https://example.com/article/12/${encodeURIComponent('خبر-عاجل')}`,
    )
    expect(seo.image?.url).toBe('https://example.com/api/media/file/cover-og.jpg')
    expect(seo.keywords).toEqual(['اقتصاد', 'سياسة'])
    expect(seo.metaKeywords).toEqual(['اقتصاد', 'سياسة'])
    expect(seo.schemaType).toBe('AnalysisNewsArticle')
    expect(seo.ogType).toBe('article')
    expect(seo.article?.section).toBe('سياسة')
    expect(seo.article?.publishedTime).toBe('2026-12-18T10:15:00.000Z')
    expect(seo.robots).toBe('index, follow')
  })

  it('article prefers meta overrides and keeps long titles short', () => {
    const seo = getArticleSeo(
      {
        id: 5,
        title: 'ع'.repeat(70),
        slug: 'title',
        excerpt: 'ملخص',
        meta: {
          title: 'عنوان SEO مخصص',
          description: 'وصف مخصص قصير',
          keywords: 'كلمة أولى، #كلمة ثانية، كلمة أولى',
        },
      },
      site,
      { baseUrl: BASE },
    )
    expect(seo.title).toBe('عنوان SEO مخصص | أخبار المثال')
    expect(seo.description).toBe('وصف مخصص قصير')
    expect(seo.metaKeywords).toEqual(['كلمة أولى', 'كلمة ثانية'])
    expect(seo.keywords).toEqual([])
    const longSeo = getArticleSeo({ id: 6, title: 'ع'.repeat(70), slug: 'x' }, site, { baseUrl: BASE })
    expect(longSeo.title).toBe('ع'.repeat(70))
  })

  it('maps article types to schema types', () => {
    expect(mapArticleSchemaType('news')).toBe('NewsArticle')
    expect(mapArticleSchemaType('interview')).toBe('NewsArticle')
    expect(mapArticleSchemaType('analysis')).toBe('AnalysisNewsArticle')
    expect(mapArticleSchemaType('opinion')).toBe('OpinionNewsArticle')
    expect(mapArticleSchemaType(undefined)).toBe('NewsArticle')
  })

  it('category path includes ancestors and pages', () => {
    const root = { id: 1, title: 'أخبار', slug: 'أخبار' }
    const child = { id: 2, title: 'سياسة', slug: 'سياسة', parent: 1, description: '' }
    const seo = getCategorySeo(child, site, { page: 2, allCategories: [root, child], baseUrl: BASE })
    expect(seo.title).toBe('سياسة - أخبار المثال - صفحة 2')
    expect(seo.canonical).toBe(
      `https://example.com/category/${encodeURIComponent('أخبار')}/${encodeURIComponent('سياسة')}/page/2`,
    )
    expect(seo.description).toContain('سياسة')
    expect(seo.robots).toBe('index, follow')
  })

  it('tag robots follow the indexability gate', () => {
    const indexable = getTagSeo(
      { title: 'اقتصاد', slug: 'اقتصاد', description: 'كل أخبار الاقتصاد' },
      site,
      { indexable: true, baseUrl: BASE },
    )
    expect(indexable.canonical).toBe(`https://example.com/tag/${encodeURIComponent('اقتصاد')}`)
    expect(indexable.robots).toBe('index, follow')
    const thin = getTagSeo({ title: 'اقتصاد', slug: 'اقتصاد' }, site, {
      indexable: false,
      baseUrl: BASE,
    })
    expect(thin.robots).toBe('noindex, follow')
    expect(thin.indexable).toBe(false)
    expect(thin.description.length).toBeGreaterThan(0)
  })

  it('trending is noindex until at least one item exists', () => {
    const empty = getTrendingSeo(site, { hasItems: false, baseUrl: BASE })
    expect(empty.title).toContain('رائج الآن')
    expect(empty.canonical).toBe('https://example.com/trending')
    expect(empty.robots).toBe('noindex, follow')
    const withItems = getTrendingSeo(site, { hasItems: true, page: 2, baseUrl: BASE })
    expect(withItems.canonical).toBe('https://example.com/trending/page/2')
    expect(withItems.title).toContain('صفحة 2')
    expect(withItems.robots).toBe('index, follow')
  })

  it('static pages infer schema type and derive description from content text', () => {
    const seo = getPageSeo(
      {
        title: 'اتصل بنا',
        slug: 'contact',
        layout: [
          {
            blockType: 'content',
            content: {
              root: {
                children: [
                  {
                    type: 'paragraph',
                    children: [{ type: 'text', text: 'يسعدنا تواصلكم مع هيئة التحرير عبر النموذج.' }],
                  },
                ],
              },
            },
          },
        ],
      },
      site,
      { baseUrl: BASE },
    )
    expect(seo.schemaType).toBe('ContactPage')
    expect(seo.title).toBe('اتصل بنا - أخبار المثال')
    expect(seo.description).toContain('يسعدنا تواصلكم')
    expect(seo.image?.url).toBe('https://example.com/api/media/file/default-og.jpg')
    const about = getPageSeo({ title: 'من نحن', slug: 'about' }, site, { baseUrl: BASE })
    expect(about.schemaType).toBe('AboutPage')
    const keywords = getPageSeo(
      { title: 'من نحن', slug: 'about', meta: { keywords: 'من نحن، فريق التحرير' } },
      site,
      { baseUrl: BASE },
    )
    expect(keywords.metaKeywords).toEqual(['من نحن', 'فريق التحرير'])
  })

  it('search SEO is noindex and has no canonical', () => {
    const seo = getSearchSeo(site)
    expect(seo.robots).toBe('noindex, follow')
    expect(seo.canonical).toBeNull()
  })
})

describe('metadata builder', () => {
  it('builds canonical, robots, OG article tags and twitter card', () => {
    const seo = getArticleSeo(
      {
        id: 9,
        title: 'عنوان الخبر',
        slug: 'عنوان-الخبر',
        excerpt: 'ملخص الخبر',
        articleType: 'opinion',
        tags: [{ title: 'رأي' }],
        category: { title: 'مقالات' },
        publishedAt: '2026-12-18T10:15:00.000Z',
        coverImage: { url: '/api/media/file/c.jpg', width: 1200, height: 630, sizes: { og: { url: '/api/media/file/c-og.jpg', width: 1200, height: 630 } } },
      },
      site,
      { baseUrl: BASE },
    )
    const meta = buildMetadata(seo)
    expect(meta.alternates?.canonical).toBe(seo.canonical)
    expect(meta.robots).toEqual({ index: true, follow: true })
    expect(meta.openGraph).toMatchObject({
      type: 'article',
      url: seo.canonical,
      siteName: 'أخبار المثال',
      section: 'مقالات',
      tags: ['رأي'],
    })
    expect(meta.twitter).toMatchObject({ card: 'summary_large_image' })
    expect(meta.keywords).toEqual(['رأي'])
  })
})

describe('schema graphs', () => {
  const home = getHomepageSeo(site, { baseUrl: BASE })

  it('home graph has Organization, WebSite and WebPage; SearchAction follows flag', () => {
    const graph = buildHomeGraph(home, site, BASE)
    const types = graph['@graph'].map((n) => n['@type'])
    expect(types).toEqual(['NewsMediaOrganization', 'WebSite', 'WebPage'])
    const website = graph['@graph'][1]
    expect(website.potentialAction).toMatchObject({ '@type': 'SearchAction' })
    const noSearch = buildHomeGraph(home, site, BASE, { searchEnabled: false })
    expect(noSearch['@graph'][1].potentialAction).toBeUndefined()
    const org = graph['@graph'][0]
    expect(org['@id']).toBe('https://example.com/#organization')
    expect(org.alternateName).toBe('شركة المثال للإعلام')
    expect(org.sameAs).toEqual(['https://x.com/example'])
    expect(org.correctionsPolicy).toBeUndefined()
  })

  it('article graph references ids, encodes URLs and omits engagement fields', () => {
    const article = {
      id: 12,
      title: 'خبر <عاجل> & مهم',
      slug: 'خبر-عاجل',
      excerpt: 'ملخص الخبر',
      authorName: 'سارة',
      articleType: 'interview',
      publishedAt: '2026-12-18T10:15:00.000Z',
      updatedAt: '2026-12-18T12:30:00.000Z',
      category: { title: 'سياسة' },
      tags: [{ title: 'اقتصاد' }],
      coverImage: {
        url: '/api/media/file/cover.jpg',
        alt: 'صورة',
        width: 1600,
        height: 900,
        sizes: {
          xlarge: { url: '/api/media/file/cover-1920.jpg', width: 1920, height: 1080 },
          og: { url: '/api/media/file/cover-og.jpg', width: 1200, height: 630 },
          square: { url: '/api/media/file/cover-sq.jpg', width: 500, height: 500 },
        },
      },
    }
    const seo = getArticleSeo(article, site, { baseUrl: BASE })
    const graph = buildArticleGraph(
      {
        article,
        seo,
        crumbs: [
          { name: 'الرئيسية', url: `${BASE}/` },
          { name: 'سياسة', url: `${BASE}/category/${encodeURIComponent('سياسة')}` },
          { name: 'خبر <عاجل> & مهم', url: seo.canonical ?? '' },
        ],
      },
      site,
      BASE,
    )
    const serialized = serializeJsonLd(graph)
    expect(serialized).not.toContain('<')
    expect(serialized).not.toContain('>')
    expect(serialized).not.toContain('&')
    const parsed = JSON.parse(serialized)
    const nodes: Array<Record<string, unknown>> = parsed['@graph']
    const types = nodes.map((n) => n['@type'])
    expect(types).toEqual([
      'NewsMediaOrganization',
      'WebSite',
      'WebPage',
      'NewsArticle',
      'BreadcrumbList',
    ])
    const articleNode = nodes[3]
    expect(articleNode['@id']).toBe(`${seo.canonical}#article`)
    expect(articleNode.headline).toBe('خبر <عاجل> & مهم')
    expect(articleNode.author).toEqual([{ '@type': 'Person', name: 'سارة' }])
    expect(articleNode.keywords).toBe('اقتصاد')
    expect(articleNode.articleSection).toBe('سياسة')
    expect(articleNode.image).toHaveLength(3)
    expect(articleNode).not.toHaveProperty('interactionStatistic')
    expect(articleNode).not.toHaveProperty('aggregateRating')
    const crumbs = nodes[4].itemListElement as Array<Record<string, unknown>>
    expect(crumbs.map((c) => c.position)).toEqual([1, 2, 3])
    expect((crumbs[2].item as string)).toContain(encodeURIComponent('خبر-عاجل'))
  })

  it('collection graph includes ItemList only when items exist and uses absolute URLs', () => {
    const seo = getTagSeo({ title: 'اقتصاد', slug: 'اقتصاد' }, site, {
      indexable: false,
      baseUrl: BASE,
    })
    const empty = buildCollectionGraph(seo, site, BASE, {
      crumbs: [{ name: 'الرئيسية', url: `${BASE}/` }, { name: 'اقتصاد', url: seo.canonical ?? '' }],
      items: [],
    })
    expect(empty['@graph'].map((n) => n['@type'])).toEqual([
      'NewsMediaOrganization',
      'WebSite',
      'CollectionPage',
      'BreadcrumbList',
    ])
    const filled = buildCollectionGraph(seo, site, BASE, {
      crumbs: [{ name: 'الرئيسية', url: `${BASE}/` }, { name: 'اقتصاد', url: seo.canonical ?? '' }],
      items: [
        { url: `${BASE}/article/1/${encodeURIComponent('خبر')}`, name: 'خبر' },
        { url: `${BASE}/article/2/${encodeURIComponent('آخر')}`, name: 'آخر' },
      ],
    })
    const itemList = filled['@graph'].find((n) => n['@type'] === 'ItemList')
    expect(itemList).toMatchObject({ numberOfItems: 2, itemListOrder: 'https://schema.org/ItemListOrderDescending' })
    const page = filled['@graph'].find((n) => n['@type'] === 'CollectionPage')
    expect(page?.mainEntity).toEqual({ '@id': `${seo.canonical}#itemlist` })
  })

  it('page graph uses AboutPage/ContactPage/WebPage and optional breadcrumb', () => {
    const page = getPageSeo({ title: 'من نحن', slug: 'about' }, site, { baseUrl: BASE })
    const graph = buildPageGraph(page, site, BASE, {
      crumbs: [{ name: 'الرئيسية', url: `${BASE}/` }, { name: 'من نحن', url: page.canonical ?? '' }],
    })
    expect(graph['@graph'].map((n) => n['@type'])).toEqual([
      'NewsMediaOrganization',
      'WebSite',
      'AboutPage',
      'BreadcrumbList',
    ])
    const noCrumb = buildPageGraph(page, site, BASE)
    expect(noCrumb['@graph']).toHaveLength(3)
  })
})

describe('auditArticle', () => {
  const complete = {
    title: 'عنوان خبر متوازن',
    slug: 'عنوان-خبر-متوازن',
    excerpt: 'ملخص مناسب للخبر يشرح التفاصيل الأساسية للقارئ بشكل واضح ومباشر دون إطالة زائدة في النص المكتوب هنا.',
    coverImage: { url: '/api/media/file/c.jpg', alt: 'صورة الخبر' },
    category: '1',
    tags: ['1', '2'],
    content: {
      root: {
        children: [
          { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'عنوان فرعي' }] },
          { type: 'paragraph', children: [{ type: 'text', text: 'نص المقال ' + 'كلمة '.repeat(40) }] },
        ],
      },
    },
    articleType: 'news',
  }

  it('reports no hard errors for a complete article', () => {
    const res = auditArticle(complete)
    expect(res.errors).toEqual([])
    expect(res.canPublish).toBe(true)
  })

  it('reports hard errors for missing required fields', () => {
    const res = auditArticle({ title: '', slug: '', articleType: 'news' })
    const errorIds = res.errors.map((item) => item.id).sort()
    expect(errorIds).toEqual(['category', 'content', 'cover', 'excerpt', 'title'])
    expect(res.canPublish).toBe(false)
  })

  it('cover image without alt is an error', () => {
    const res = auditArticle({ ...complete, coverImage: { url: '/x.jpg', alt: '  ' } })
    expect(res.errors.some((item) => item.id === 'cover')).toBe(true)
  })

  it('reports warnings for long title, short excerpt, no tags, no headers', () => {
    const res = auditArticle({
      ...complete,
      title: 'ع'.repeat(71),
      excerpt: 'قصير',
      tags: [],
      content: {
        root: {
          type: 'root',
          children: [
            { type: 'paragraph', children: [{ type: 'text', text: 'كلمة '.repeat(120) }] },
          ],
        },
      },
    })
    const ids = res.warnings.map((item) => item.id)
    expect(ids).toContain('title')
    expect(ids).toContain('excerpt')
    expect(ids).toContain('tags')
    expect(ids).toContain('headings')
    expect(res.canPublish).toBe(true)
  })
})
