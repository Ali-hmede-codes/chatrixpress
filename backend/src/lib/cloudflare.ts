/**
 * Cloudflare edge purge client (docs/09-caching-and-performance.md section 4).
 * Server-only; never import from a client component. The API token is read from
 * env at call time and is never logged or returned.
 */

import { invalidatePublicReads } from './public-cache'

export const CF_API_BASE = 'https://api.cloudflare.com/client/v4'
export const PURGE_URL_BATCH_SIZE = 30
export const PURGE_TIMEOUT_MS = 5000

export type PurgeFetch = typeof fetch

export type PurgeEnv = {
  enabled: boolean
  zoneId: string
  apiToken: string
  baseUrl: string
}

export type PurgeLogger = {
  info: (message: string) => void
  error: (message: string) => void
}

export type PurgeOptions = {
  fetchImpl?: PurgeFetch
  env?: Partial<PurgeEnv>
  logger?: PurgeLogger
  retries?: number
  timeoutMs?: number
}

export type PurgeResult = {
  ok: boolean
  purgedUrls: number
  requests: number
  errors: string[]
  skipped?: 'disabled' | 'not-configured'
}

const defaultLogger: PurgeLogger = {
  info: (message) => console.info(message),
  error: (message) => console.error(message),
}

export function readPurgeEnv(): PurgeEnv {
  const baseUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '')
  return {
    enabled: process.env.CLOUDFLARE_PURGE_ENABLED === 'true',
    zoneId: process.env.CLOUDFLARE_ZONE_ID || '',
    apiToken: process.env.CLOUDFLARE_API_TOKEN || '',
    baseUrl,
  }
}

/**
 * Normalize a path/URL to the exact absolute URL used in cache keys.
 * Same-origin only; invalid/external/unsafe values return null. Arabic path
 * segments are percent-encoded by WHATWG URL exactly once.
 */
export function normalizePurgeUrl(input: string, baseUrl: string): string | null {
  if (typeof input !== 'string') return null
  const raw = input.trim()
  if (!raw) return null
  if (/[\u0000-\u001F\u007F]/.test(raw)) return null
  let base: URL
  try {
    base = new URL(baseUrl)
  } catch {
    return null
  }
  // Reject protocol-relative and non-http(s) inputs explicitly.
  if (raw.startsWith('//')) return null
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) && !/^https?:/i.test(raw)) return null
  let url: URL
  try {
    url = new URL(raw, base)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.origin !== base.origin) return null
  url.hash = ''
  return url.toString()
}

export function normalizePurgeUrls(paths: Iterable<string>, baseUrl: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const path of paths) {
    const normalized = normalizePurgeUrl(path, baseUrl)
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    out.push(normalized)
  }
  return out
}

async function postPurge(
  body: Record<string, unknown>,
  env: PurgeEnv,
  fetchImpl: PurgeFetch,
  logger: PurgeLogger,
  retries: number,
  timeoutMs: number,
): Promise<{ ok: boolean; error?: string }> {
  const endpoint = `${CF_API_BASE}/zones/${encodeURIComponent(env.zoneId)}/purge_cache`
  let lastError = 'unknown error'
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (response.ok) return { ok: true }
      const status = response.status
      lastError = `HTTP ${status}`
      if (status < 500 && status !== 429) break
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
    }
  }
  logger.error(`[purge] Cloudflare purge request failed: ${lastError}`)
  return { ok: false, error: lastError }
}

function resolveOptions(options: PurgeOptions): {
  env: PurgeEnv
  fetchImpl: PurgeFetch
  logger: PurgeLogger
  retries: number
  timeoutMs: number
} {
  return {
    env: { ...readPurgeEnv(), ...(options.env ?? {}) },
    fetchImpl: options.fetchImpl ?? fetch,
    logger: options.logger ?? defaultLogger,
    retries: options.retries ?? 2,
    timeoutMs: options.timeoutMs ?? PURGE_TIMEOUT_MS,
  }
}

function configIssue(env: PurgeEnv): string | null {
  if (!env.zoneId) return 'CLOUDFLARE_ZONE_ID is empty'
  if (!env.apiToken) return 'CLOUDFLARE_API_TOKEN is empty'
  return null
}

/**
 * Every public content change ends in one of the two purges below, also when
 * Cloudflare is disabled, so they clear the origin's own reads as well: once
 * before the request and again after it, because a slow purge can outlive the
 * first pause while the change is still uncommitted.
 */
async function withPublicReadInvalidation(purge: () => Promise<PurgeResult>): Promise<PurgeResult> {
  invalidatePublicReads()
  try {
    return await purge()
  } finally {
    invalidatePublicReads()
  }
}

/** Purge specific public URLs by URL (chunked). Never throws. */
export function purgeUrls(paths: Iterable<string>, options: PurgeOptions = {}): Promise<PurgeResult> {
  return withPublicReadInvalidation(() => requestUrlPurge(paths, options))
}

/** Purge the entire zone cache. Use only for global changes. Never throws. */
export function purgeEverything(options: PurgeOptions = {}): Promise<PurgeResult> {
  return withPublicReadInvalidation(() => requestFullPurge(options))
}

async function requestUrlPurge(paths: Iterable<string>, options: PurgeOptions): Promise<PurgeResult> {
  const { env, fetchImpl, logger, retries, timeoutMs } = resolveOptions(options)
  const list = Array.isArray(paths) ? paths : Array.from(paths)
  const urls = normalizePurgeUrls(list, env.baseUrl)
  const result: PurgeResult = { ok: true, purgedUrls: 0, requests: 0, errors: [] }

  if (urls.length === 0) {
    logger.info('[purge] No purge targets; skipping.')
    return result
  }
  if (!env.enabled) {
    logger.info(`[purge] Disabled; would purge ${urls.length} URL(s).`)
    return { ...result, skipped: 'disabled' }
  }
  const issue = configIssue(env)
  if (issue) {
    logger.error(`[purge] Not configured (${issue}); ${urls.length} URL(s) left to edge TTL.`)
    return { ...result, ok: false, skipped: 'not-configured', errors: [issue] }
  }

  for (let i = 0; i < urls.length; i += PURGE_URL_BATCH_SIZE) {
    const batch = urls.slice(i, i + PURGE_URL_BATCH_SIZE)
    result.requests += 1
    const response = await postPurge({ files: batch }, env, fetchImpl, logger, retries, timeoutMs)
    if (response.ok) {
      result.purgedUrls += batch.length
    } else {
      result.ok = false
      result.errors.push(response.error ?? 'unknown error')
      logger.error(`[purge] Failed to purge ${batch.length} URL(s) (batch ${Math.floor(i / PURGE_URL_BATCH_SIZE) + 1}).`)
    }
  }
  if (result.ok) logger.info(`[purge] Purged ${result.purgedUrls} URL(s) in ${result.requests} request(s).`)
  return result
}

async function requestFullPurge(options: PurgeOptions): Promise<PurgeResult> {
  const { env, fetchImpl, logger, retries, timeoutMs } = resolveOptions(options)
  const result: PurgeResult = { ok: true, purgedUrls: 0, requests: 0, errors: [] }
  if (!env.enabled) {
    logger.info('[purge] Disabled; would purge everything.')
    return { ...result, skipped: 'disabled' }
  }
  const issue = configIssue(env)
  if (issue) {
    logger.error(`[purge] Not configured (${issue}); purge-everything left to edge TTL.`)
    return { ...result, ok: false, skipped: 'not-configured', errors: [issue] }
  }
  result.requests = 1
  const response = await postPurge({ purge_everything: true }, env, fetchImpl, logger, retries, timeoutMs)
  if (!response.ok) {
    result.ok = false
    result.errors.push(response.error ?? 'unknown error')
    logger.error('[purge] purge-everything failed; relying on 300s edge TTL.')
    return result
  }
  logger.info('[purge] Purged everything.')
  return result
}
