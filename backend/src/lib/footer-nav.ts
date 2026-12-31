import type { CategoryNode } from './categories'
import type { FeatureFlags } from './flags'
import { buildHeaderCategoryNavigation, normalizeHeaderPath } from './header-nav'
import { AUTHORS_INDEX_PATH, pagePath } from './urls'

export type FooterLink = { label: string; url: string; newTab: boolean }

export type FooterColumn = {
  key: string
  title: string
  links: FooterLink[]
}

export type FooterPage = { id: string | number; title?: unknown; slug?: unknown }

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function relationKey(value: unknown): string {
  const id = value && typeof value === 'object' ? (value as { id?: unknown }).id : value
  return String(id ?? '')
}

function isSafeFooterUrl(url: string): boolean {
  if (url.startsWith('/')) return !url.startsWith('//')
  return /^https:\/\//i.test(url)
}

/** Links to optional public routes disappear with their feature flag. */
function isEnabledRoute(path: string, flags: FeatureFlags): boolean {
  if (path === '/search') return flags.search
  if (path.startsWith('/tag/')) return flags.tags && flags.tagPages
  if (path === '/stories' || path.startsWith('/stories/')) return flags.stories
  if (path === '/trending' || path.startsWith('/trending/')) {
    return flags.trending && flags.trendingPage
  }
  return true
}

/**
 * Footer columns from the `footer` global: main categories (header order), then the site's pages, then
 * the manual columns. A manual link that repeats an automatic one is hidden, and
 * so is a manual column left without links.
 */
export function buildFooterColumns({
  footer,
  categories,
  pages,
  flags,
  hasAuthors,
}: {
  footer: Record<string, unknown> | null
  categories: CategoryNode[]
  pages: FooterPage[]
  flags: FeatureFlags
  hasAuthors: boolean
}): FooterColumn[] {
  const columns: FooterColumn[] = []

  if (footer?.showCategories !== false) {
    const links = buildHeaderCategoryNavigation(categories, Number.POSITIVE_INFINITY)
      .top.filter((category) => category.label)
      .map(({ label, url }) => ({ label, url, newTab: false }))
    if (links.length > 0) columns.push({ key: 'categories', title: 'الأقسام', links })
  }

  if (footer?.showPages !== false) {
    const hidden = new Set(
      (Array.isArray(footer?.hiddenPages) ? footer.hiddenPages : []).map(relationKey),
    )
    const links = pages
      .filter((page) => text(page.title) && text(page.slug) && !hidden.has(String(page.id)))
      .map((page) => ({
        label: text(page.title),
        url: pagePath(text(page.slug)),
        newTab: false,
      }))
    if (flags.trending && flags.trendingPage) {
      links.push({ label: 'رائج الآن', url: '/trending', newTab: false })
    }
    if (flags.stories) links.push({ label: 'القصص', url: '/stories', newTab: false })
    if (hasAuthors) {
      links.push({ label: 'كتّاب المنصة', url: AUTHORS_INDEX_PATH, newTab: false })
    }
    if (links.length > 0) columns.push({ key: 'pages', title: 'الصفحات', links })
  }

  const automatic = new Set(
    columns.flatMap((column) => column.links.map((link) => normalizeHeaderPath(link.url))),
  )
  const manual = Array.isArray(footer?.columns) ? footer.columns : []
  for (const [index, column] of manual.entries()) {
    const title = text(column?.title)
    const links = (Array.isArray(column?.links) ? column.links : [])
      .map((link: { label?: unknown; url?: unknown; newTab?: unknown } | null) => ({
        label: text(link?.label),
        url: text(link?.url),
        newTab: link?.newTab === true,
      }))
      .filter(({ label, url }: FooterLink) => {
        if (!label || !isSafeFooterUrl(url)) return false
        const path = normalizeHeaderPath(url)
        return !automatic.has(path) && isEnabledRoute(path, flags)
      })
    if (title && links.length > 0) columns.push({ key: `manual-${index}`, title, links })
  }
  return columns
}
