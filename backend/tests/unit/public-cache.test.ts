import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { purgeUrls } from '../../src/lib/cloudflare'
import {
  cachedPublicRead,
  INVALIDATION_PAUSE_MS,
  invalidatePublicReads,
  PUBLIC_READ_FRESH_MS,
  PUBLIC_READ_MAX_ENTRIES,
  PUBLIC_READ_STALE_MS,
} from '../../src/lib/public-cache'

const settle = () => vi.advanceTimersByTimeAsync(0)

describe('shared public reads', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    invalidatePublicReads()
    vi.advanceTimersByTime(INVALIDATION_PAUSE_MS)
  })
  afterEach(() => vi.useRealTimers())

  it('loads once for simultaneous and repeated visitors', async () => {
    const load = vi.fn(async () => 'a')
    expect(await Promise.all([cachedPublicRead('k', load), cachedPublicRead('k', load)])).toEqual([
      'a',
      'a',
    ])
    await cachedPublicRead('k', load)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('serves the old value while refreshing, then the new one', async () => {
    let value = 'old'
    const load = vi.fn(async () => value)
    await cachedPublicRead('k', load)
    value = 'new'
    vi.advanceTimersByTime(PUBLIC_READ_FRESH_MS)
    expect(await cachedPublicRead('k', load)).toBe('old')
    await settle()
    expect(await cachedPublicRead('k', load)).toBe('new')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('never serves values older than the stale limit', async () => {
    let value = 'old'
    const load = async () => value
    await cachedPublicRead('k', load)
    value = 'new'
    vi.advanceTimersByTime(PUBLIC_READ_FRESH_MS + PUBLIC_READ_STALE_MS)
    expect(await cachedPublicRead('k', load)).toBe('new')
  })

  it('does not store failures or missing documents', async () => {
    const load = vi
      .fn<() => Promise<string | null>>()
      .mockRejectedValueOnce(new Error('db'))
      .mockResolvedValueOnce(null)
      .mockResolvedValue('found')
    await expect(cachedPublicRead('k', load)).rejects.toThrow('db')
    expect(await cachedPublicRead('k', load)).toBeNull()
    expect(await cachedPublicRead('k', load)).toBe('found')
  })

  it('is cleared by every purge, even with Cloudflare disabled', async () => {
    let value = 'before publish'
    const load = vi.fn(async () => value)
    await cachedPublicRead('k', load)
    await purgeUrls(['/'], {
      env: { enabled: false },
      logger: { info: () => {}, error: () => {} },
    })
    // Until the change commits, reads see the database and are not stored.
    expect(await cachedPublicRead('k', load)).toBe('before publish')
    value = 'after publish'
    expect(await cachedPublicRead('k', load)).toBe('after publish')
  })

  it('drops a load that was already running when content changed', async () => {
    let finish: (value: string) => void = () => {}
    const slow = cachedPublicRead('k', () => new Promise<string>((resolve) => (finish = resolve)))
    invalidatePublicReads()
    finish('old')
    expect(await slow).toBe('old')
    vi.advanceTimersByTime(INVALIDATION_PAUSE_MS)
    expect(await cachedPublicRead('k', async () => 'new')).toBe('new')
  })

  it('keeps a bounded number of entries', async () => {
    const load = vi.fn(async () => 'v')
    for (let i = 0; i <= PUBLIC_READ_MAX_ENTRIES; i += 1) await cachedPublicRead(`k${i}`, load)
    await cachedPublicRead('k0', load)
    expect(load).toHaveBeenCalledTimes(PUBLIC_READ_MAX_ENTRIES + 2)
  })
})
