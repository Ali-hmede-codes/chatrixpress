/**
 * Pre-publish editorial checklist and effective SEO preview helpers
 * (docs/21 section 4.3, docs/22 section 4.1). Pure functions: warnings never
 * block a valid publish; hard required fields are validated by Payload and the
 * article publish hook.
 */

import { lexicalToPlainText } from '../lexical'
import { slugAudit, type EffectiveSeo, type SeoMediaLike } from './effective'
import { collapseWhitespace, isArabicFriendlySlug, textLength, truncateText } from './text'

export type AuditSeverity = 'error' | 'warning' | 'ok' | 'info'

export type AuditItem = {
  id: string
  label: string
  severity: AuditSeverity
  message: string
}

export type AuditArticleInput = {
  title?: string | null
  slug?: string | null
  excerpt?: string | null
  coverImage?: SeoMediaLike | string | number | null
  category?: unknown
  tags?: unknown[] | null
  content?: unknown
  articleType?: string | null
  relatedArticles?: unknown[] | null
}

export type ArticleAuditOptions = {
  hasDefaultOgImage?: boolean
}

export type ArticleAuditResult = {
  items: AuditItem[]
  errors: AuditItem[]
  warnings: AuditItem[]
  /** Can this article be published without hard required-field errors? */
  canPublish: boolean
}

function hasContent(value: unknown): boolean {
  if (!value) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (typeof value === 'object') {
    return lexicalToPlainText(value).trim().length > 0
  }
  return false
}

function hasRelation(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value as object).length > 0
  return true
}

type HeadingInfo = { hasHeading: boolean; textLength: number }

/** Count characters outside H2/H3 headings for the "no headings" hint. */
function inspectHeadings(content: unknown): HeadingInfo {
  let hasHeading = false
  const bodyParts: string[] = []
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const record = node as Record<string, unknown>
    const type = record.type
    const tag = typeof record.tag === 'string' ? record.tag.toLowerCase() : ''
    if (type === 'heading' && (tag === 'h2' || tag === 'h3')) {
      hasHeading = true
      return
    }
    if (typeof record.text === 'string') {
      bodyParts.push(record.text)
      return
    }
    if (Array.isArray(record.children)) {
      for (const child of record.children) walk(child)
    }
  }
  if (content && typeof content === 'object') {
    const root = (content as Record<string, unknown>).root ?? content
    if (Array.isArray(root)) {
      for (const child of root) walk(child)
    } else {
      walk(root)
    }
  }
  return {
    hasHeading,
    textLength: collapseWhitespace(bodyParts.join(' ')).length,
  }
}

/**
 * Evaluate the editorial checklist. `seo` is the computed effective SEO object
 * (getArticleSeo) when available; it is used for title/description/OG checks.
 */
export function auditArticle(
  article: AuditArticleInput,
  options: { seo?: EffectiveSeo; hasDefaultOgImage?: boolean } = {},
): ArticleAuditResult {
  const items: AuditItem[] = []
  const add = (
    id: string,
    label: string,
    severity: AuditSeverity,
    message: string,
  ) => {
    items.push({ id, label, severity, message })
  }

  // Title
  const title = collapseWhitespace(article.title)
  if (!title) {
    add('title', 'العنوان', 'error', 'العنوان مطلوب للنشر.')
  } else if (textLength(title) > 70) {
    add(
      'title',
      'العنوان',
      'warning',
      `العنوان طويل (${textLength(title)} حرفًا). يُفضّل ألا يتجاوز 70 حرفًا لعرض أفضل في النتائج.`,
    )
  } else {
    add('title', 'العنوان', 'ok', 'العنوان مناسب.')
  }

  // Excerpt
  const excerpt = collapseWhitespace(article.excerpt)
  if (!excerpt) {
    add('excerpt', 'الملخص', 'error', 'الملخص مطلوب للنشر.')
  } else {
    const len = textLength(excerpt)
    if (len < 80) {
      add('excerpt', 'الملخص', 'warning', `الملخص قصير (${len} حرفًا). اكتب ملخصًا أوضح (80–300 حرف).`)
    } else if (len > 300) {
      add('excerpt', 'الملخص', 'warning', `الملخص طويل (${len} حرفًا). الحد الأقصى 300 حرف.`)
    } else {
      add('excerpt', 'الملخص', 'ok', 'الملخص مناسب.')
    }
  }

  // Slug
  const slugCheck = slugAudit(article.slug)
  add(
    'slug',
    'الرابط المختصر',
    slugCheck.level === 'ok' ? 'ok' : 'warning',
    slugCheck.message,
  )

  // Cover image + alt text
  const cover =
    typeof article.coverImage === 'object' && article.coverImage !== null
      ? (article.coverImage as SeoMediaLike)
      : null
  const coverIsIdOnly =
    (typeof article.coverImage === 'string' || typeof article.coverImage === 'number') &&
    Boolean(article.coverImage)
  if (!cover && !coverIsIdOnly) {
    add('cover', 'صورة الغلاف', 'error', 'صورة الغلاف مطلوبة للنشر.')
  } else if (cover && !collapseWhitespace(cover.alt)) {
    add('cover', 'صورة الغلاف', 'error', 'النص البديل (alt) لصورة الغلاف مطلوب.')
  } else {
    add('cover', 'صورة الغلاف', 'ok', 'صورة الغلاف جاهزة.')
  }

  // Category
  if (!hasRelation(article.category)) {
    add('category', 'التصنيف', 'error', 'التصنيف الرئيسي مطلوب للنشر.')
  } else {
    add('category', 'التصنيف', 'ok', 'التصنيف محدد.')
  }

  // Body content (required on publish)
  if (!hasContent(article.content)) {
    add('content', 'نص المقال', 'error', 'نص المقال مطلوب للنشر.')
  } else {
    add('content', 'نص المقال', 'ok', 'نص المقال موجود.')
  }

  // Tags count
  const tagCount = Array.isArray(article.tags) ? article.tags.length : 0
  if (tagCount === 0) {
    add('tags', 'الوسوم', 'warning', 'لا توجد وسوم. أضف من 1 إلى 10 وسوم لتساعد القراء والبحث.')
  } else if (tagCount > 10) {
    add('tags', 'الوسوم', 'warning', 'الحد الأقصى 10 وسوم للمقال.')
  } else {
    add('tags', 'الوسوم', 'ok', 'الوسوم محددة.')
  }

  // Effective SEO lengths (from computed values when passed)
  if (options.seo) {
    const titleLen = textLength(options.seo.title)
    if (titleLen > 65) {
      add(
        'seo-title',
        'عنوان محرك البحث',
        'warning',
        `عنوان SEO الفعّال طويل (${titleLen} حرفًا). استخدم حقل عنوان SEO أو عنوانًا أقصر.`,
      )
    } else {
      add('seo-title', 'عنوان محرك البحث', 'ok', `عنوان SEO الفعّال مناسب (${titleLen} حرفًا).`)
    }
    const descLen = textLength(options.seo.description)
    if (descLen > 160) {
      add(
        'seo-description',
        'وصف محرك البحث',
        'warning',
        `وصف SEO الفعّال طويل (${descLen} حرفًا). استخدم حقل وصف SEO أو ملخصًا أقصر.`,
      )
    } else {
      add('seo-description', 'وصف محرك البحث', 'ok', `وصف SEO الفعّال مناسب (${descLen} حرفًا).`)
    }
    if (!options.seo.image) {
      add(
        'og-image',
        'صورة المشاركة',
        'warning',
        'لا توجد صورة مشاركة (OG). أضف صورة غلاف أو صورة OG افتراضية في إعدادات الموقع.',
      )
    } else {
      add('og-image', 'صورة المشاركة', 'ok', 'صورة المشاركة متاحة.')
    }
  } else if (options.hasDefaultOgImage === false && !cover) {
    add('og-image', 'صورة المشاركة', 'warning', 'لا توجد صورة مشاركة (OG) ولا صورة غلاف.')
  }

  // Headings hint
  const headings = inspectHeadings(article.content)
  if (!headings.hasHeading && headings.textLength > 500) {
    add('headings', 'العناوين الفرعية', 'warning', 'النص طويل بلا عناوين فرعية (H2/H3). أضف عناوين لتسهيل القراءة.')
  } else if (headings.hasHeading) {
    add('headings', 'العناوين الفرعية', 'ok', 'يحتوي النص على عناوين فرعية.')
  }

  // Related manual info
  add(
    'related',
    'المقالات ذات الصلة',
    'info',
    hasRelation(article.relatedArticles)
      ? 'تم اختيار مقالات ذات صلة يدويًا.'
      : 'لم تُختر مقالات ذات صلة يدويًا؛ سيُستخدم البديل التلقائي.',
  )

  const errors = items.filter((item) => item.severity === 'error')
  const warnings = items.filter((item) => item.severity === 'warning')
  return { items, errors, warnings, canPublish: errors.length === 0 }
}

export { isArabicFriendlySlug, truncateText }
