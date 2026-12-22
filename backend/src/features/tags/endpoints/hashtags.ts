import type { PayloadHandler, PayloadRequest } from 'payload'

import { getUserRole } from '../../../access'
import { parseHashtagInput } from '../lib/input'
import {
  cleanTagTitle,
  MAX_ARTICLE_TAGS,
  tagKeyFromTitle,
  validateTagTitle,
} from '../lib/key'

type TagSummary = { id: string | number; title: string; slug: string }

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

function summarize(tag: Record<string, unknown>): TagSummary | null {
  const id = tag.id
  const title = typeof tag.title === 'string' ? tag.title : ''
  const slug = typeof tag.slug === 'string' ? tag.slug : ''
  if ((typeof id !== 'string' && typeof id !== 'number') || !title) return null
  return { id, title, slug }
}

async function findTagByKey(
  req: PayloadRequest,
  key: string,
): Promise<TagSummary | null> {
  const found = await req.payload.find({
    collection: 'tags',
    where: { key: { equals: key } },
    limit: 1,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    req,
  })
  const doc = found.docs[0] as unknown as Record<string, unknown> | undefined
  return doc ? summarize(doc) : null
}

/**
 * Tags can have search aliases (for example «اقتصاد» for «الاقتصاد»). If the
 * exact key does not exist, reuse a tag whose alias matches the typed value
 * instead of creating a duplicate.
 */
async function findTagByAlias(
  req: PayloadRequest,
  key: string,
  title: string,
): Promise<TagSummary | null> {
  const found = await req.payload.find({
    collection: 'tags',
    where: { aliases: { like: title } },
    limit: 30,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    req,
  })
  for (const raw of found.docs as unknown as Array<Record<string, unknown>>) {
    const aliases = Array.isArray(raw.aliases) ? raw.aliases : []
    const matches = aliases.some(
      (alias) => typeof alias === 'string' && tagKeyFromTitle(alias) === key,
    )
    if (matches) return summarize(raw)
  }
  return null
}

async function findReusableTag(
  req: PayloadRequest,
  key: string,
  title: string,
): Promise<TagSummary | null> {
  const exact = await findTagByKey(req, key)
  if (exact) return exact
  return findTagByAlias(req, key, title)
}

function queryValue(req: PayloadRequest, name: string): string {
  const raw =
    req.searchParams?.get(name) ??
    new URL(req.url ?? '', 'http://local').searchParams.get(name)
  return raw?.trim() ?? ''
}

/**
 * Search existing tags for the editor suggestions menu. Matching uses the same
 * Arabic normalization as the tag key, plus title/alias substring matches.
 * Exact key and alias matches are sorted first.
 */
async function suggestTags(req: PayloadRequest, rawQuery: string): Promise<TagSummary[]> {
  const title = cleanTagTitle(rawQuery).slice(0, 80)
  if (!title) return []
  const key = tagKeyFromTitle(title)
  if (!key) return []

  const found = await req.payload.find({
    collection: 'tags',
    where: {
      or: [
        { title: { like: title } },
        { key: { like: key } },
        { aliases: { like: title } },
      ],
    },
    limit: 40,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    req,
    sort: 'title',
  })

  const score = (raw: Record<string, unknown>): number => {
    const docKey =
      typeof raw.key === 'string' && raw.key
        ? raw.key
        : tagKeyFromTitle(typeof raw.title === 'string' ? raw.title : '')
    const aliases = Array.isArray(raw.aliases) ? raw.aliases : []
    const aliasExact = aliases.some(
      (alias) => typeof alias === 'string' && tagKeyFromTitle(alias) === key,
    )
    if (docKey === key || aliasExact) return 0
    if (docKey.startsWith(key)) return 1
    if (docKey.includes(key)) return 2
    return 3
  }

  return (found.docs as unknown as Array<Record<string, unknown>>)
    .sort((left, right) => {
      const difference = score(left) - score(right)
      if (difference !== 0) return difference
      return String(left.title ?? '').localeCompare(String(right.title ?? ''), 'ar')
    })
    .slice(0, 8)
    .map(summarize)
    .filter((tag): tag is TagSummary => Boolean(tag))
}

function idList(req: PayloadRequest): Array<string | number> {
  const raw = queryValue(req, 'ids')
  if (!raw) return []
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, MAX_ARTICLE_TAGS)
}

/**
 * GET /api/hashtags?ids=1,2 — resolve selected tag ids to titles for the editor.
 * GET /api/hashtags?q=اقتصاد — search existing tags for the suggestions menu.
 */
export const getHashtags: PayloadHandler = async (req) => {
  if (!getUserRole(req.user)) return json({ error: 'يلزم تسجيل الدخول.' }, 403)
  const ids = idList(req)
  if (ids.length === 0) {
    const query = queryValue(req, 'q')
    if (!query) return json({ tags: [] })
    try {
      return json({ tags: await suggestTags(req, query) })
    } catch {
      return json({ tags: [], error: 'تعذّر البحث في الوسوم.' }, 500)
    }
  }

  const found = await req.payload.find({
    collection: 'tags',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    req,
  })
  const byId = new Map<string, TagSummary>()
  for (const raw of found.docs as unknown as Array<Record<string, unknown>>) {
    const tag = summarize(raw)
    if (tag) byId.set(String(tag.id), tag)
  }
  const tags: TagSummary[] = []
  for (const id of ids) {
    const tag = byId.get(String(id))
    if (tag) tags.push(tag)
  }
  return json({ tags })
}

/**
 * POST /api/hashtags — resolve typed hashtags to tags, creating missing ones
 * with the normal tag hooks (normalized key + Arabic slug). Any signed-in staff
 * member may create tags, matching the tags collection permission.
 */
export const resolveHashtags: PayloadHandler = async (req) => {
  if (!getUserRole(req.user)) return json({ error: 'يلزم تسجيل الدخول.' }, 403)

  let body: unknown
  try {
    if (typeof req.json !== 'function') throw new Error('missing json parser')
    body = await req.json()
  } catch {
    return json({ error: 'الطلب غير صالح.' }, 400)
  }
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const fromText = typeof record.text === 'string' ? parseHashtagInput(record.text) : []
  const fromValues = Array.isArray(record.values)
    ? record.values.flatMap((value) => (typeof value === 'string' ? parseHashtagInput(value) : []))
    : []
  const titles: string[] = []
  const seen = new Set<string>()
  for (const title of [...fromValues, ...fromText]) {
    const check = validateTagTitle(title)
    const dedupe = check.key || title
    if (!dedupe || seen.has(dedupe)) continue
    seen.add(dedupe)
    titles.push(check.value)
  }
  if (titles.length === 0) {
    return json({ tags: [], errors: ['اكتب اسم وسم واحد على الأقل.'] }, 400)
  }

  const tags: TagSummary[] = []
  const errors: string[] = []
  for (const title of titles.slice(0, MAX_ARTICLE_TAGS)) {
    const check = validateTagTitle(title)
    if (check.error) {
      errors.push(check.error)
      continue
    }
    try {
      const existing = await findReusableTag(req, check.key, check.value)
      if (existing) {
        tags.push(existing)
        continue
      }
      const created = await req.payload.create({
        collection: 'tags',
        data: { title: check.value },
        depth: 0,
        overrideAccess: false,
        req,
        user: req.user,
      } as never)
      const tag = summarize(created as unknown as Record<string, unknown>)
      if (tag) tags.push(tag)
    } catch (error) {
      // A concurrent create can win the unique key race; reuse that tag if so.
      const existing = await findReusableTag(req, check.key, check.value).catch(() => null)
      if (existing) {
        tags.push(existing)
      } else {
        const message =
          error && typeof error === 'object' && 'message' in error
            ? String((error as { message?: unknown }).message)
            : ''
        errors.push(message || `تعذّر إنشاء الوسم «${check.value}».`)
      }
    }
  }
  if (titles.length > MAX_ARTICLE_TAGS) {
    errors.push(`يمكن إضافة ${MAX_ARTICLE_TAGS} وسوم كحد أقصى للمقال الواحد.`)
  }

  return json({ tags, errors }, tags.length > 0 ? 200 : 400)
}
