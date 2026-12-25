/**
 * Short-lived in-process cache for anonymous public reads (ADR-0031).
 *
 * Only data read with `user: null` and access rules enforced may be stored:
 * entries are shared by every visitor. The Cloudflare purge helpers clear it
 * on every public content change, so a publish shows immediately; the time
 * limits below only bound changes made outside this process.
 */

/** Younger entries are served without touching the database. */
export const PUBLIC_READ_FRESH_MS = 30_000
/** Older entries are still served once while a refresh runs behind them. */
export const PUBLIC_READ_STALE_MS = 5 * 60_000
/**
 * Change hooks run before their transaction commits. Reads in this window go
 * straight to the database so old rows cannot be stored again.
 */
export const INVALIDATION_PAUSE_MS = 2_000
export const PUBLIC_READ_MAX_ENTRIES = 400

type Entry = { value: Promise<unknown>; loadedAt: number; refreshing: boolean }
type Store = { entries: Map<string, Entry>; pausedUntil: number }

// Next bundles pages and route handlers separately; share one store per process.
const globalStore = globalThis as typeof globalThis & { __publicReadStore?: Store }
const store: Store = (globalStore.__publicReadStore ??= {
  entries: new Map(),
  pausedUntil: 0,
})

function put(key: string, value: Promise<unknown>): Entry {
  const entry: Entry = { value, loadedAt: Date.now(), refreshing: false }
  store.entries.delete(key)
  store.entries.set(key, entry)
  for (const oldest of store.entries.keys()) {
    if (store.entries.size <= PUBLIC_READ_MAX_ENTRIES) break
    store.entries.delete(oldest)
  }
  return entry
}

/**
 * Return the cached value for `key`, loading it at most once at a time.
 * Failed loads and null results are never stored, so `load` must throw on
 * error instead of returning an empty fallback.
 */
export function cachedPublicRead<T>(
  key: string,
  load: () => Promise<T>,
  freshMs: number = PUBLIC_READ_FRESH_MS,
): Promise<T> {
  const now = Date.now()
  if (now < store.pausedUntil) return load()

  const hit = store.entries.get(key)
  const age = hit ? now - hit.loadedAt : Infinity
  if (hit && age < freshMs) return hit.value as Promise<T>

  if (hit && age < freshMs + PUBLIC_READ_STALE_MS) {
    if (!hit.refreshing) {
      hit.refreshing = true
      load().then(
        (value) => {
          // Skip when an invalidation or a newer load replaced this entry.
          if (store.entries.get(key) !== hit) return
          if (value === null || value === undefined) store.entries.delete(key)
          else put(key, Promise.resolve(value))
        },
        () => {
          hit.refreshing = false
        },
      )
    }
    return hit.value as Promise<T>
  }

  const value = load()
  const entry = put(key, value)
  const drop = () => {
    if (store.entries.get(key) === entry) store.entries.delete(key)
  }
  value.then((result) => {
    if (result === null || result === undefined) drop()
  }, drop)
  return value
}

/** Forget every cached public read. Called for each public content change. */
export function invalidatePublicReads(): void {
  store.entries.clear()
  store.pausedUntil = Date.now() + INVALIDATION_PAUSE_MS
}
