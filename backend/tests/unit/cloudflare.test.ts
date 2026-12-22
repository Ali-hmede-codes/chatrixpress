import { describe, expect, it, vi } from 'vitest'

import {
  normalizePurgeUrl,
  normalizePurgeUrls,
  purgeEverything,
  purgeUrls,
} from '../../src/lib/cloudflare'

const ENV = {
  enabled: true,
  zoneId: 'zone123',
  apiToken: 'secret-token',
  baseUrl: 'https://example.com',
}

function fakeResponse(ok: boolean, status = ok ? 200 : 500) {
  return { ok, status } as Response
}

describe('normalizePurgeUrl', () => {
  it('encodes Arabic paths exactly once and keeps the origin', () => {
    const raw = '/article/12/خبر-عاجل'
    const fromRaw = normalizePurgeUrl(raw, ENV.baseUrl)
    expect(fromRaw).toBe(
      `https://example.com/article/12/${encodeURIComponent('خبر-عاجل')}`,
    )
    // Pre-encoded input must not be double-encoded.
    expect(normalizePurgeUrl(fromRaw as string, ENV.baseUrl)).toBe(fromRaw)
    expect(normalizePurgeUrl('/tag/اقتصاد', ENV.baseUrl)).toBe(
      `https://example.com/tag/${encodeURIComponent('اقتصاد')}`,
    )
  })

  it('drops hashes and rejects external, protocol-relative and unsafe inputs', () => {
    expect(normalizePurgeUrl('/sitemap.xml#top', ENV.baseUrl)).toBe('https://example.com/sitemap.xml')
    expect(normalizePurgeUrl('https://evil.example/x', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('//evil.example/x', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('javascript:alert(1)', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('data:text/html,x', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('ftp://example.com/x', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('/x\nInjected: 1', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('', ENV.baseUrl)).toBeNull()
    expect(normalizePurgeUrl('   ', ENV.baseUrl)).toBeNull()
  })

  it('de-duplicates normalized URLs', () => {
    expect(
      normalizePurgeUrls(
        ['/', '/', 'https://example.com/', '/tag/أخبار', '/tag/%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1'],
        ENV.baseUrl,
      ),
    ).toEqual(['https://example.com/', `https://example.com/tag/${encodeURIComponent('أخبار')}`])
  })
})

describe('purgeUrls', () => {
  it('no-ops with a log when disabled (local dev/tests)', async () => {
    const fetchImpl = vi.fn()
    const logger = { info: vi.fn(), error: vi.fn() }
    const res = await purgeUrls(['/'], {
      env: { ...ENV, enabled: false },
      fetchImpl,
      logger,
    })
    expect(res).toMatchObject({ ok: true, skipped: 'disabled', purgedUrls: 0 })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(logger.info).toHaveBeenCalled()
  })

  it('sends chunked files payload with bearer auth and Arabic URL encoded', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(fakeResponse(true))
    const calls: Array<{ url: string; init: RequestInit }> = []
    fetchImpl.mockImplementation(async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return fakeResponse(true)
    })
    const paths = Array.from({ length: 31 }, (_, i) => (i === 0 ? '/article/1/خبر' : `/p${i}`))
    const res = await purgeUrls(paths, { env: ENV, fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(res).toMatchObject({ ok: true, purgedUrls: 31, requests: 2 })
    expect(calls[0].url).toBe('https://api.cloudflare.com/client/v4/zones/zone123/purge_cache')
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token')
    const body0 = JSON.parse(calls[0].init.body as string)
    expect(body0.files).toHaveLength(30)
    expect(body0.files[0]).toBe(
      `https://example.com/article/1/${encodeURIComponent('خبر')}`,
    )
    const body1 = JSON.parse(calls[1].init.body as string)
    expect(body1.files).toHaveLength(1)
  })

  it('never throws and logs failures; does not leak the token', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down'))
    const logger = { info: vi.fn(), error: vi.fn() }
    const res = await purgeUrls(['/', '/tag/أخبار'], {
      env: ENV,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger,
      retries: 1,
    })
    expect(res.ok).toBe(false)
    expect(res.errors.length).toBeGreaterThan(0)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    for (const call of [...logger.info.mock.calls, ...logger.error.mock.calls]) {
      expect(String(call[0])).not.toContain('secret-token')
    }
  })

  it('retries on 5xx and succeeds', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(fakeResponse(false, 503))
      .mockResolvedValueOnce(fakeResponse(true))
    const res = await purgeUrls(['/'], { env: ENV, fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(res.ok).toBe(true)
    expect(res.requests).toBe(1)
    expect(res.purgedUrls).toBe(1)
  })

  it('does not retry on 403 and reports not configured without calling API', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(fakeResponse(false, 403))
    const res = await purgeUrls(['/'], {
      env: ENV,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger: { info: vi.fn(), error: vi.fn() },
    })
    expect(res.ok).toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    const unconfigured = vi.fn()
    const res2 = await purgeUrls(['/'], {
      env: { ...ENV, apiToken: '' },
      fetchImpl: unconfigured as unknown as typeof fetch,
      logger: { info: vi.fn(), error: vi.fn() },
    })
    expect(res2).toMatchObject({ ok: false, skipped: 'not-configured' })
    expect(unconfigured).not.toHaveBeenCalled()
  })

  it('skips with no targets', async () => {
    const fetchImpl = vi.fn()
    const res = await purgeUrls([], {
      env: ENV,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger: { info: vi.fn(), error: vi.fn() },
    })
    expect(res).toMatchObject({ ok: true, purgedUrls: 0, requests: 0 })
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('purgeEverything', () => {
  it('sends purge_everything true', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(fakeResponse(true))
    const res = await purgeEverything({
      env: ENV,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger: { info: vi.fn(), error: vi.fn() },
    })
    expect(res).toMatchObject({ ok: true, requests: 1 })
    const body = JSON.parse(fetchImpl.mock.calls[0][1].body)
    expect(body).toEqual({ purge_everything: true })
  })

  it('no-ops when disabled and never throws on failure', async () => {
    const disabled = vi.fn()
    const res = await purgeEverything({
      env: { ...ENV, enabled: false },
      fetchImpl: disabled as unknown as typeof fetch,
      logger: { info: vi.fn(), error: vi.fn() },
    })
    expect(res).toMatchObject({ ok: true, skipped: 'disabled' })
    expect(disabled).not.toHaveBeenCalled()

    const failing = vi.fn().mockResolvedValue(fakeResponse(false, 500))
    const res2 = await purgeEverything({
      env: ENV,
      fetchImpl: failing as unknown as typeof fetch,
      logger: { info: vi.fn(), error: vi.fn() },
      retries: 0,
    })
    expect(res2.ok).toBe(false)
  })
})
