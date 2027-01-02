import {
  commitTransaction,
  initTransaction,
  killTransaction,
  type PayloadRequest,
} from 'payload'

import { purgeUrls } from '../../lib/cloudflare'
import { resolveFeatureFlags } from '../../lib/flags'
import { resolveTimeZone } from '../../lib/format'
import { announce } from '../webhooks/queue'
import {
  BRIEF_TITLE,
  briefCountLabel,
  readBriefSettings,
  selectBriefItems,
  type BriefSettings,
} from './lib/brief'
import { isBriefDue } from './lib/schedule'

export const NEWS_BRIEF_TASK = 'buildNewsBrief'
const HOUR_MS = 60 * 60 * 1000
/** Breaking rows live 24 hours, so older briefs cannot contain a current row. */
const USED_IDS_WINDOW_MS = 48 * HOUR_MS
const LOG_DAYS = 30

type AnyRecord = Record<string, unknown>

export type LooseBriefPayload = {
  find: (args: AnyRecord) => Promise<{ docs: AnyRecord[] }>
  findByID: (args: AnyRecord) => Promise<AnyRecord | null>
  findGlobal: (args: AnyRecord) => Promise<AnyRecord | null>
  create: (args: AnyRecord) => Promise<AnyRecord>
  update: (args: AnyRecord) => Promise<AnyRecord>
}

export const loosePayload = (req: PayloadRequest): LooseBriefPayload =>
  req.payload as unknown as LooseBriefPayload

export type BuildResult =
  | { status: 'off' | 'notDue' | 'empty' }
  | { status: 'created'; id: string; count: number; sent: boolean }

/** Saved settings, with «off» also when breaking news is off for the whole site. */
export async function loadBriefSettings(
  req: PayloadRequest,
): Promise<BriefSettings & { savedAt: Date | null }> {
  const payload = loosePayload(req)
  const [doc, flags] = await Promise.all([
    payload.findGlobal({ slug: 'news-brief', depth: 0, req }),
    payload.findGlobal({ slug: 'feature-flags', depth: 0, req }),
  ])
  const settings = readBriefSettings(doc)
  return {
    ...settings,
    enabled: settings.enabled && resolveFeatureFlags(flags).breaking,
    savedAt: doc?.updatedAt ? new Date(String(doc.updatedAt)) : null,
  }
}

/** The newest check, or with `withItems` the newest brief that readers can see. */
export async function latestBrief(
  req: PayloadRequest,
  { withItems = false }: { withItems?: boolean } = {},
): Promise<AnyRecord | null> {
  const result = await loosePayload(req).find({
    collection: 'news-briefs',
    where: withItems ? { count: { greater_than: 0 } } : {},
    sort: '-createdAt',
    limit: 1,
    pagination: false,
    depth: 0,
    req,
  })
  return result.docs[0] ?? null
}

async function build(
  req: PayloadRequest,
  trigger: 'auto' | 'manual',
  now: Date,
): Promise<BuildResult> {
  const payload = loosePayload(req)
  const settings = await loadBriefSettings(req)
  if (!settings.enabled) return { status: 'off' }

  if (trigger === 'auto') {
    const last = await latestBrief(req)
    const lastRunAt = last ? new Date(String(last.createdAt)) : null
    if (!isBriefDue(lastRunAt, settings.savedAt, now, settings.intervalHours, resolveTimeZone())) {
      return { status: 'notDue' }
    }
  }

  const [breaking, recent] = await Promise.all([
    payload.findGlobal({ slug: 'breaking-news', depth: 0, req }),
    payload.find({
      collection: 'news-briefs',
      where: { createdAt: { greater_than: new Date(now.getTime() - USED_IDS_WINDOW_MS).toISOString() } },
      select: { sourceIds: true },
      pagination: false,
      depth: 0,
      req,
    }),
  ])
  const items = selectBriefItems({
    rows: breaking?.items,
    words: settings.words,
    usedIds: recent.docs.flatMap((doc) => (Array.isArray(doc.sourceIds) ? doc.sourceIds.map(String) : [])),
    maxItems: settings.maxItems,
    now,
  })
  // An automatic check is recorded even when empty, so it is not repeated.
  if (items.length === 0 && trigger === 'manual') return { status: 'empty' }

  const brief = await payload.create({
    collection: 'news-briefs',
    data: { trigger, count: items.length, items, sourceIds: items.map((item) => item.id) },
    depth: 0,
    req,
  })
  if (items.length === 0) return { status: 'empty' }

  const sent = settings.sendWebhook
    ? await announce({
        req,
        event: 'news_brief.created',
        sourceId: String(brief.id),
        title: `${BRIEF_TITLE} (${briefCountLabel(items.length)})`,
      })
    : 0
  return { status: 'created', id: String(brief.id), count: items.length, sent: sent > 0 }
}

/** Delete old checks, but never the brief that readers currently see. */
async function pruneBriefs(req: PayloadRequest, now: Date): Promise<void> {
  const current = await latestBrief(req, { withItems: true })
  await req.payload.db.deleteMany({
    collection: 'news-briefs',
    where: {
      and: [
        { createdAt: { less_than: new Date(now.getTime() - LOG_DAYS * 24 * HOUR_MS).toISOString() } },
        ...(current ? [{ id: { not_equals: current.id } }] : []),
      ],
    },
    req,
  })
}

// Next bundles the job runner and the API routes separately; share one queue.
const shared = globalThis as typeof globalThis & { __newsBriefQueue?: Promise<unknown> }

/**
 * Build a brief now («manual») or if its time has come («auto»). One at a time:
 * a button press during a scheduled run must not put the same news in two
 * briefs. The brief and its webhook messages are saved together or not at all.
 */
export function runNewsBrief(
  req: PayloadRequest,
  trigger: 'auto' | 'manual',
  now?: Date,
): Promise<BuildResult> {
  const run = async (): Promise<BuildResult> => {
    const at = now ?? new Date()
    const ownsTransaction = await initTransaction(req)
    let result: BuildResult
    try {
      result = await build(req, trigger, at)
      if (result.status === 'created') await pruneBriefs(req, at)
      if (ownsTransaction) await commitTransaction(req)
    } catch (error) {
      if (ownsTransaction) await killTransaction(req)
      throw error
    }
    if (result.status === 'created') await purgeUrls(['/'])
    return result
  }
  const next = (shared.__newsBriefQueue ?? Promise.resolve()).then(run, run)
  shared.__newsBriefQueue = next.catch(() => undefined)
  return next
}

/** Job handler, every 5 minutes. Most runs only find that it is not time yet. */
export async function buildScheduledNewsBrief({
  req,
}: {
  req: PayloadRequest
}): Promise<{ output: { result: string } }> {
  const result = await runNewsBrief(req, 'auto')
  return { output: { result: result.status } }
}
