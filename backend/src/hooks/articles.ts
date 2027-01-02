import { APIError, ValidationError } from 'payload'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeOperationHook,
  CollectionBeforeValidateHook,
} from 'payload'

import { authorsCanPublish, getUserId, getUserRole, isAdminUser } from '../access'
import { slugifyArabic } from '../lib/arabic'
import { purgeUrls } from '../lib/cloudflare'
import { findTextLimitErrors } from '../lib/article-limits'
import { deriveAutoExcerpt } from '../lib/excerpt'
import {
  DEFAULT_FEATURE_FLAGS,
  resolveFeatureFlags,
  type FeatureFlags,
} from '../lib/flags'
import { isValidSlug } from '../lib/arabic'
import {
  categoryPathFromSlugs,
  articlePath,
  articleShortPath,
  tagPath,
} from '../lib/urls'
import {
  getCategorySlugPath,
  type CategoryNode,
} from '../lib/categories'
import { lexicalToPlainText } from '../lib/lexical'
import { auditArticle } from '../lib/seo/audit'
import { autoSeoMetaForArticle, mergeAutoSeoMeta } from '../lib/seo/autoMeta'
import { collapseWhitespace } from '../lib/seo/text'
import { parseVideoUrl } from '../lib/video'

type AnyRecord = Record<string, unknown>

type LoosePayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[]; totalDocs: number }>
  findByID: (args: AnyRecord) => Promise<AnyRecord | null>
  findGlobal: (args: AnyRecord) => Promise<AnyRecord>
  count: (args: AnyRecord) => Promise<{ totalDocs: number }>
}

function loosePayload(req: { payload: unknown }): LoosePayload {
  return req.payload as unknown as LoosePayload
}

function relationId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const record = value as AnyRecord
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
  }
  return null
}

function relationIds(value: unknown): Array<string | number> {
  const list = Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]
  const out: Array<string | number> = []
  for (const entry of list) {
    const id = relationId(entry)
    if (id !== null) out.push(id)
  }
  return out
}

/**
 * Resolve managed tag titles for the automatic meta keywords. The tag list can
 * contain populated docs, IDs, or a mix; preserve the article's tag order and
 * drop titles that no longer resolve.
 */
async function resolveTagTitles(
  payload: LoosePayload,
  rawTags: unknown,
): Promise<string[]> {
  const list = Array.isArray(rawTags) ? rawTags : rawTags ? [rawTags] : []
  if (list.length === 0) return []

  const byId = new Map<string, string>()
  const missingIds: Array<string | number> = []
  for (const entry of list) {
    const id = relationId(entry)
    if (id === null) continue
    if (entry && typeof entry === 'object') {
      const title = (entry as AnyRecord).title
      if (typeof title === 'string' && title.trim()) {
        byId.set(String(id), collapseWhitespace(title))
        continue
      }
    }
    if (!missingIds.some((existing) => String(existing) === String(id))) {
      missingIds.push(id)
    }
  }

  if (missingIds.length > 0) {
    const found = await payload.find({
      collection: 'tags',
      where: { id: { in: missingIds } },
      limit: missingIds.length,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    for (const tag of found.docs) {
      const id = relationId(tag)
      if (id === null) continue
      const title = (tag as AnyRecord).title
      if (typeof title === 'string' && title.trim()) {
        byId.set(String(id), collapseWhitespace(title))
      }
    }
  }

  const seen = new Set<string>()
  const out: string[] = []
  for (const entry of list) {
    let title = ''
    if (entry && typeof entry === 'object') {
      const direct = (entry as AnyRecord).title
      if (typeof direct === 'string' && direct.trim()) title = collapseWhitespace(direct)
    }
    if (!title) {
      const id = relationId(entry)
      if (id !== null) title = byId.get(String(id)) ?? ''
    }
    if (!title) continue
    const key = title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(title)
  }
  return out
}

function hasContentValue(value: unknown): boolean {
  if (!value) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (typeof value === 'object') return lexicalToPlainText(value).trim().length > 0
  return false
}

function nonEmptyString(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

async function lookupUserName(
  payload: LoosePayload,
  userId: string | number | null,
): Promise<string | null> {
  if (userId === null) return null
  try {
    const user = await payload.findByID({
      collection: 'users',
      id: userId,
      depth: 0,
      overrideAccess: true,
    })
    return typeof user?.name === 'string' && user.name.trim() ? user.name.trim() : null
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------ */
/* Slug validation / generation (beforeValidate)                       */
/* ------------------------------------------------------------------ */

export const validateArticleSlug: CollectionBeforeValidateHook = ({ data, operation, originalDoc }) => {
  if (!data) return data
  const original = (originalDoc ?? {}) as AnyRecord
  const hasSlugInput = data.slug !== undefined && data.slug !== null
  const rawSlug = hasSlugInput ? String(data.slug).trim() : ''

  if (!rawSlug) {
    // Only generate when creating or when the editor explicitly cleared the slug.
    if (operation === 'create' || hasSlugInput) {
      const title =
        (typeof data.title === 'string' && data.title) ||
        (typeof original.title === 'string' ? original.title : '')
      data.slug = slugifyArabic(title, 'news')
    }
    return data
  }

  if (!isValidSlug(rawSlug)) {
    throw new APIError(
      'رابط المقال (slug) غير صالح: استخدم حروفًا عربية أو لاتينية وأرقامًا وشرطات مفردة فقط (بدون مسافات، وبحد أقصى 100 حرف).',
      400,
    )
  }
  data.slug = rawSlug
  return data
}

/**
 * The excerpt is optional in the simplified editor: when it is empty and the
 * body has text, derive a short card/SEO summary from the first sentences.
 * Runs before autoFillArticleSeo so meta.description follows the new excerpt.
 */
export const autoFillArticleExcerpt: CollectionBeforeValidateHook = ({
  data,
  operation,
  originalDoc,
}) => {
  if (!data || (operation !== 'create' && operation !== 'update')) return data
  const original = (originalDoc ?? {}) as AnyRecord
  const current = data.excerpt !== undefined ? data.excerpt : original.excerpt
  if (typeof current === 'string' && current.trim()) return data
  const content = data.content !== undefined ? data.content : original.content
  const derived = deriveAutoExcerpt(content, 200)
  if (derived) data.excerpt = derived
  return data
}

/**
 * Fill meta title, description, keywords and image automatically from the
 * current article. Once an editor replaces a value it is preserved; clearing a
 * field returns it to automatic sync on the next save.
 */
export const autoFillArticleSeo: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data || (operation !== 'create' && operation !== 'update')) return data

  const payload = loosePayload(req)
  const original = (originalDoc ?? {}) as AnyRecord
  const currentTitle = data.title !== undefined ? data.title : original.title
  const currentExcerpt = data.excerpt !== undefined ? data.excerpt : original.excerpt
  const currentCover = data.coverImage !== undefined ? data.coverImage : original.coverImage
  const currentTags = data.tags !== undefined ? data.tags : original.tags

  const [currentTagTitles, previousTagTitles] = await Promise.all([
    resolveTagTitles(payload, currentTags),
    operation === 'update'
      ? resolveTagTitles(payload, original.tags)
      : Promise.resolve([] as string[]),
  ])

  const currentAuto = autoSeoMetaForArticle({
    title: currentTitle,
    excerpt: currentExcerpt,
    tagTitles: currentTagTitles,
    coverImage: currentCover,
  })
  const previousAuto = autoSeoMetaForArticle({
    title: original.title,
    excerpt: original.excerpt,
    tagTitles: previousTagTitles,
    coverImage: original.coverImage,
  })

  data.meta = mergeAutoSeoMeta({
    operation,
    previousMeta: original.meta,
    incomingMeta: data.meta,
    previousAuto,
    currentAuto,
  })
  return data
}

/* ------------------------------------------------------------------ */
/* Author publishing guard (beforeOperation)                           */
/* ------------------------------------------------------------------ */

/**
 * Author publishing guard (docs/05 section 4). Unless the admin allows authors
 * to publish, they can never publish, unpublish, or schedule: every author
 * write is forced to draft-mode so the live published row is never changed.
 */
export const authorPublishGuard: CollectionBeforeOperationHook = async ({
  args,
  operation,
  req,
}) => {
  if (operation !== 'create' && operation !== 'update') return args
  const role = getUserRole(req.user)
  if (role !== 'author') return args

  const opArgs = args as unknown as {
    data?: AnyRecord
    draft?: boolean
    autosave?: boolean
    overrideAccess?: boolean
  }
  // Local API operations that explicitly bypass access control are server/system work.
  if (opArgs.overrideAccess === true) return args
  if (await authorsCanPublish(req)) return args

  const data = opArgs.data && typeof opArgs.data === 'object' ? opArgs.data : undefined

  if (data?._status === 'published') {
    throw new APIError(
      'لا تملك صلاحية نشر المقالات أو جدولتها أو إلغاء نشرها. احفظ التعديلات كمسودة ليراجعها المسؤول.',
      403,
    )
  }

  if (operation === 'create') {
    if (data) data._status = 'draft'
    else opArgs.data = { _status: 'draft' }
    return args
  }

  // Update: always write a pending draft version, never the live row.
  opArgs.draft = true
  opArgs.autosave = false
  return args
}

/* ------------------------------------------------------------------ */
/* beforeChange: author, authorName, admin fields, publishedAt         */
/* ------------------------------------------------------------------ */

export const enforceArticleFields: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const out: AnyRecord = { ...data }
  const original = (originalDoc ?? {}) as AnyRecord
  const role = getUserRole(req.user)
  const actorId = getUserId(req.user)
  const payload = loosePayload(req)

  if (operation === 'create') {
    if (actorId !== null && (role === 'admin' || role === 'author')) {
      // Server sets the author from the session; ignore any client-sent value.
      out.author = actorId
      const name = await lookupUserName(payload, actorId)
      if (name) out.authorName = name
      if (role === 'author') {
        // Authors create drafts unless allowed to publish, and never set admin-only fields.
        if (!(await authorsCanPublish(req))) out._status = 'draft'
        out.featured = false
        out.breaking = false
        out.trending = false
        delete out.trendingUntil
        delete out.relatedArticles
        delete out.publishedAt
      }
    } else if (!req.user) {
      // System create (seed/import): keep requested author, sync snapshot name.
      const requested = relationId(out.author)
      if (requested !== null) {
        const name = await lookupUserName(payload, requested)
        if (name) out.authorName = name
      }
    }
  } else {
    // Update
    if (role === 'author') {
      // Defense in depth: never accept admin-only fields or byline changes from authors.
      if (original.author !== undefined) out.author = original.author
      else delete out.author
      if (original.authorName !== undefined) out.authorName = original.authorName
      else delete out.authorName
      if (original.publishedAt !== undefined) out.publishedAt = original.publishedAt
      else delete out.publishedAt
      if (original.featured !== undefined) out.featured = original.featured
      else delete out.featured
      if (original.breaking !== undefined) out.breaking = original.breaking
      else delete out.breaking
      if (original.trending !== undefined) out.trending = original.trending
      else delete out.trending
      if (original.trendingUntil !== undefined) out.trendingUntil = original.trendingUntil
      else delete out.trendingUntil
      if (original.relatedArticles !== undefined) out.relatedArticles = original.relatedArticles
      else delete out.relatedArticles
    } else if (role === 'admin' || !req.user) {
      // Admin or system update: author snapshot follows the selected author.
      const nextAuthorId =
        out.author !== undefined ? relationId(out.author) : relationId(original.author)
      const prevAuthorId = relationId(original.author)
      if (out.author !== undefined && String(nextAuthorId) !== String(prevAuthorId)) {
        const name = await lookupUserName(payload, nextAuthorId)
        out.authorName = name ?? (typeof original.authorName === 'string' ? original.authorName : null)
      } else if (out.authorName !== undefined && out.author === undefined) {
        // authorName is read-only: ignore direct client edits unless author changed.
        if (original.authorName !== undefined) out.authorName = original.authorName
        else delete out.authorName
      } else if (out.authorName === undefined && original.authorName === undefined && nextAuthorId !== null) {
        const name = await lookupUserName(payload, nextAuthorId)
        if (name) out.authorName = name
      }
    }
  }

  // Auto-set publishedAt on first publish when empty. Never overwrite an existing value.
  const effectiveStatus = out._status !== undefined ? out._status : original._status
  const effectivePublishedAt = out.publishedAt !== undefined ? out.publishedAt : original.publishedAt
  if (effectiveStatus === 'published' && !effectivePublishedAt) {
    out.publishedAt = new Date().toISOString()
  }

  return out
}

/* ------------------------------------------------------------------ */
/* beforeChange: relation validation (tags, relatedArticles)           */
/* ------------------------------------------------------------------ */

export const validateArticleRelations: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const payload = loosePayload(req)
  const original = (originalDoc ?? {}) as AnyRecord

  if (data.tags !== undefined) {
    const incoming = Array.isArray(data.tags) ? data.tags : data.tags === null ? [] : [data.tags]
    const ids = relationIds(incoming)
    const unique: Array<string | number> = []
    const seen = new Set<string>()
    for (const id of ids) {
      const key = String(id)
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(id)
    }
    if (unique.length > 10) {
      throw new APIError('يمكن إضافة 10 وسوم كحد أقصى للمقال الواحد.', 400)
    }
    if (unique.length > 0) {
      const found = await payload.find({
        collection: 'tags',
        where: { id: { in: unique } },
        limit: unique.length,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
      if (found.totalDocs !== unique.length) {
        throw new APIError('أحد الوسوم المختارة غير موجود. اختر وسومًا صالحة أو أنشئ وسمًا جديدًا أولاً.', 400)
      }
    }
    data.tags = unique
  }

  if (data.relatedArticles !== undefined) {
    const incoming = Array.isArray(data.relatedArticles)
      ? data.relatedArticles
      : data.relatedArticles === null
        ? []
        : [data.relatedArticles]
    const ids = relationIds(incoming)
    const unique: Array<string | number> = []
    const seen = new Set<string>()
    for (const id of ids) {
      const key = String(id)
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(id)
    }
    if (unique.length > 3) {
      throw new APIError('يمكن اختيار 3 مقالات ذات صلة كحد أقصى.', 400)
    }
    const selfId = relationId((data as AnyRecord).id ?? original.id)
    if (selfId !== null && unique.some((id) => String(id) === String(selfId))) {
      throw new APIError('لا يمكن أن يكون المقال مرتبطًا بنفسه ضمن المقالات ذات الصلة.', 400)
    }
    if (unique.length > 0) {
      const found = await payload.find({
        collection: 'articles',
        where: { id: { in: unique } },
        limit: unique.length,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
      if (found.totalDocs !== unique.length) {
        throw new APIError('أحد المقالات ذات الصلة غير موجود.', 400)
      }
    }
    data.relatedArticles = unique
  }

  if (data.videoUrl !== undefined) {
    const raw = typeof data.videoUrl === 'string' ? data.videoUrl.trim() : ''
    if (raw && !parseVideoUrl(raw)) {
      throw new APIError(
        'رابط الفيديو غير مدعوم. استخدم رابط HTTPS من YouTube أو Vimeo أو ملف MP4/WebM/Ogg مباشر.',
        400,
      )
    }
    data.videoUrl = raw || null
  }

  if (data.videoFile !== undefined) {
    const id = relationId(data.videoFile)
    if (id !== null) {
      const found = await payload.find({
        collection: 'videos',
        where: { id: { equals: id } },
        limit: 1,
        depth: 0,
        pagination: false,
        overrideAccess: true,
      })
      if (found.totalDocs === 0) {
        throw new APIError('الفيديو المرفوع غير موجود.', 400)
      }
    }
    data.videoFile = id
  }

  // Defense in depth: an author never creates a live article unless the admin allows it.
  if (
    operation === 'create' &&
    getUserRole(req.user) === 'author' &&
    !(await authorsCanPublish(req))
  ) {
    data._status = 'draft'
  }

  return data
}

/* ------------------------------------------------------------------ */
/* beforeChange: publish completeness validation                        */
/* ------------------------------------------------------------------ */

/** Every missing field is reported at once, with the error placed on its own box. */
export const validateArticlePublish: CollectionBeforeChangeHook = async ({
  collection,
  data,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const original = (originalDoc ?? {}) as AnyRecord
  const merged: AnyRecord = { ...original, ...data }
  if (merged._status !== 'published') return data

  const errors: { path: string; label: string; message: string }[] = []
  const missing = (path: string, label: string, message: string) =>
    errors.push({ path, label, message })
  if (!nonEmptyString(merged.title)) missing('title', 'العنوان', 'اكتب عنوان المقال.')
  if (!nonEmptyString(merged.slug)) missing('slug', 'الرابط المختصر', 'اكتب الرابط المختصر.')
  if (!relationId(merged.coverImage)) {
    missing('coverImage', 'صورة الغلاف', 'الصورة مطلوبة. ارفع صورة للمقال.')
  }
  if (!hasContentValue(merged.content)) missing('content', 'نص المقال', 'اكتب نص المقال.')
  if (!relationId(merged.category)) missing('category', 'التصنيف', 'اختر تصنيف المقال.')

  if (errors.length > 0) {
    throw new ValidationError({ collection: collection.slug, errors, req }, req.t)
  }
  return data
}

/** Refuses to publish text over its limit, with the error placed on its own box. */
export const validateArticleTextLimits: CollectionBeforeChangeHook = ({
  collection,
  data,
  originalDoc,
  req,
}) => {
  if (!data) return data
  const original = (originalDoc ?? {}) as AnyRecord
  if ((data._status ?? original._status) !== 'published') return data

  const errors = findTextLimitErrors(data, original)
  if (errors.length > 0) {
    throw new ValidationError({ collection: collection.slug, errors, req }, req.t)
  }
  return data
}

/* ------------------------------------------------------------------ */
/* Cache purge (afterChange / afterDelete)                              */
/* ------------------------------------------------------------------ */

async function readFlags(payload: LoosePayload): Promise<FeatureFlags> {
  try {
    const doc = await payload.findGlobal({
      slug: 'feature-flags',
      overrideAccess: false,
      depth: 0,
    })
    return resolveFeatureFlags(doc)
  } catch {
    return { ...DEFAULT_FEATURE_FLAGS }
  }
}

function sameInstant(a: unknown, b: unknown): boolean {
  if (!a || !b) return false
  const da = a instanceof Date ? a : new Date(String(a))
  const db = b instanceof Date ? b : new Date(String(b))
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return false
  return da.getTime() === db.getTime()
}

const PUBLIC_ARTICLE_FIELDS = [
  'title',
  'slug',
  'excerpt',
  'content',
  'coverImage',
  'coverCaption',
  'videoFile',
  'videoUrl',
  'videoTitle',
  'category',
  'tags',
  'articleType',
  'author',
  'authorName',
  'publishedAt',
  'featured',
  'breaking',
  'trending',
  'trendingUntil',
  'meta',
  '_status',
] as const

function stableValue(value: unknown): string {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'object') {
    if (Array.isArray(value)) return `[${value.map(stableValue).join(',')}]`
    const record = value as AnyRecord
    if (record.id !== undefined) return `ref:${String(record.id)}`
    return JSON.stringify(record)
  }
  return JSON.stringify(value)
}

export function publicArticleChanged(before: AnyRecord, after: AnyRecord): boolean {
  for (const field of PUBLIC_ARTICLE_FIELDS) {
    if (stableValue(before[field]) !== stableValue(after[field])) return true
  }
  return false
}

async function categoryPaths(categoryId: string | number | null, all: CategoryNode[]): Promise<string[]> {
  if (categoryId === null) return []
  const category = all.find((c) => String((c as { id?: unknown }).id) === String(categoryId))
  if (!category) return []
  const slugs = getCategorySlugPath(category, all)
  const out: string[] = []
  for (let i = 1; i <= slugs.length; i += 1) {
    out.push(categoryPathFromSlugs(slugs.slice(0, i)))
  }
  return out
}

type PurgeState = {
  id?: unknown
  slug?: unknown
  _status?: unknown
  category?: unknown
  tags?: unknown
}

async function collectPurgeTargets(
  payload: LoosePayload,
  states: Array<PurgeState | null | undefined>,
): Promise<string[]> {
  const targets = new Set<string>(['/', '/sitemap.xml', '/news-sitemap.xml'])
  const flags = await readFlags(payload)

  let categories: CategoryNode[] = []
  try {
    const res = await payload.find({
      collection: 'categories',
      limit: 1000,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    categories = res.docs as CategoryNode[]
  } catch {
    categories = []
  }

  const tagIds = new Set<string>()
  const tagIdList: Array<string | number> = []
  for (const state of states) {
    if (!state) continue
    if (state.id !== undefined && state.slug && String(state.slug).trim()) {
      targets.add(articlePath({ id: String(state.id), slug: String(state.slug) }))
      targets.add(articleShortPath(String(state.id)))
    }
    const catId = relationId(state.category)
    if (catId !== null) {
      for (const path of await categoryPaths(catId, categories)) targets.add(path)
    }
    for (const id of relationIds(state.tags)) {
      const key = String(id)
      if (!tagIds.has(key)) {
        tagIds.add(key)
        tagIdList.push(id)
      }
    }
  }

  if (tagIdList.length > 0 && flags.tags && flags.tagPages) {
    try {
      const tags = await payload.find({
        collection: 'tags',
        where: { id: { in: tagIdList } },
        limit: tagIdList.length,
        pagination: false,
        depth: 0,
        overrideAccess: false,
      })
      for (const tag of tags.docs) {
        if (typeof tag.slug === 'string' && tag.slug) targets.add(tagPath(tag.slug))
      }
    } catch {
      // Non-fatal: sitemap/home/article targets still purge.
    }
  }

  if (flags.trending && flags.trendingPage) targets.add('/trending')
  return Array.from(targets)
}

async function purgeArticleStates(
  req: Parameters<CollectionAfterChangeHook>[0]['req'],
  states: Array<PurgeState | null | undefined>,
): Promise<void> {
  try {
    const payload = loosePayload(req)
    const targets = await collectPurgeTargets(payload, states)
    const result = await purgeUrls(targets)
    if (!result.ok) console.error('[articles] purge failed; edge TTL fallback applies.')
  } catch (error) {
    console.error('[articles] purge target collection failed; edge TTL fallback applies.', error)
  }
}

/**
 * The live row is read with the same `req` so it comes from the transaction that
 * is still open: any other connection sees the row as it was before this save
 * and the purge would be skipped. `disableErrors` keeps a missing row from
 * aborting that transaction.
 */
export const purgeArticleAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  try {
    const payload = loosePayload(req)
    const saved = doc as AnyRecord
    let liveDoc: AnyRecord | null = null
    try {
      liveDoc = await payload.findByID({
        collection: 'articles',
        id: saved.id as string | number,
        draft: false,
        depth: 0,
        overrideAccess: true,
        disableErrors: true,
        req: req as never,
      })
    } catch {
      liveDoc = null
    }
    if (!liveDoc) return doc

    if (operation === 'create') {
      if (liveDoc._status === 'published') {
        await purgeArticleStates(req, [liveDoc as PurgeState])
      }
      return doc
    }

    // Draft-only save: the live row was not touched, so no public change.
    const liveWrite = sameInstant(saved.updatedAt, liveDoc.updatedAt)
    if (!liveWrite) return doc

    const previous = (previousDoc ?? null) as AnyRecord | null
    const previousIsLive =
      previous && previous.id !== undefined && String(previous.id) === String(liveDoc.id)
        ? previous
        : null

    if (previousIsLive && !publicArticleChanged(previousIsLive, liveDoc)) return doc
    if (!previousIsLive && liveDoc._status !== 'published' && previous && previous._status !== 'published') {
      return doc
    }

    await purgeArticleStates(req, [
      liveDoc as PurgeState,
      previousIsLive ? (previousIsLive as PurgeState) : null,
      !previousIsLive && previous?._status === 'published' ? (previous as PurgeState) : null,
    ])
  } catch (error) {
    console.error('[articles] afterChange purge handling failed; edge TTL fallback applies.', error)
  }
  return doc
}

export const purgeArticleAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  try {
    const deleted = (doc ?? null) as AnyRecord | null
    if (!deleted) return doc
    const payload = loosePayload(req)
    // Deleting a version row leaves the live row in place: public output unchanged.
    let liveExists = false
    if (deleted.id !== undefined) {
      try {
        const live = await payload.findByID({
          collection: 'articles',
          id: deleted.id as string | number,
          draft: false,
          depth: 0,
          overrideAccess: true,
          disableErrors: true,
          req: req as never,
        })
        liveExists = Boolean(live)
      } catch {
        liveExists = false
      }
    }
    if (liveExists) return doc
    if (deleted._status === 'published') {
      await purgeArticleStates(req, [deleted as PurgeState])
    }
  } catch (error) {
    console.error('[articles] afterDelete purge handling failed; edge TTL fallback applies.', error)
  }
  return doc
}

/**
 * Server-side SEO checklist fallback (docs/21 section 4.3, docs/22 section 4.1,
 * cut-list item 3). Warnings never block publishing; they are recorded in the
 * server log because the custom live SEO preview component is deferred. The
 * admin Preview button uses the shared effective-SEO helpers and gives editors
 * the visual check.
 */
export const logArticleAuditAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  try {
    const saved = (doc ?? null) as AnyRecord | null
    if (!saved || saved._status !== 'published') return doc
    const audit = auditArticle(saved as never)
    if (audit.warnings.length > 0) {
      req.payload.logger.warn({
        msg: `[seo-audit] published article ${String(saved.id)} has ${audit.warnings.length} non-blocking SEO warning(s): ${audit.warnings
          .map((item) => item.id)
          .join(', ')}`,
      })
    }
  } catch (error) {
    // The audit is advisory; never fail a save because of it.
    console.error('[seo-audit] check failed.', error)
  }
  return doc
}

export { parentIdOf } from '../lib/categories'
