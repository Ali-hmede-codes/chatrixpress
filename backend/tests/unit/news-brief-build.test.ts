import type { PayloadRequest } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { runNewsBrief } from '../../src/features/news-brief/build'

vi.mock('../../src/lib/cloudflare', () => ({ purgeUrls: vi.fn() }))

/** Just enough of Payload for the real builder: two stored globals and the briefs. */
function site(settings: Record<string, unknown>, lastBriefAt: string) {
  const create = vi.fn(async (_args: unknown) => ({ id: 2 }))
  const globals: Record<string, unknown> = {
    'news-brief': { enabled: true, ...settings },
    'feature-flags': { breaking: true },
    'breaking-news': {
      items: [{ id: 'new', headline: 'خبر جديد', breaking: true, addedAt: '2026-12-31T12:20:00Z' }],
    },
  }
  const payload = {
    findGlobal: async ({ slug }: { slug: string }) => globals[slug] ?? null,
    find: async () => ({ docs: [{ id: 1, createdAt: lastBriefAt, sourceIds: [] }] }),
    create,
    db: { beginTransaction: async () => null, deleteMany: async () => undefined },
  }
  return { create, req: { payload } as unknown as PayloadRequest }
}

describe('saving the news brief settings', () => {
  beforeEach(() => void vi.stubEnv('SITE_TIMEZONE', 'UTC'))
  afterEach(() => void vi.unstubAllEnvs())

  // The last brief was at 12:00 with 4 hours; 1 hour was saved at 14:30.
  const changed = { interval: '1', updatedAt: '2026-12-31T14:30:00.000Z' }

  it('does not build a brief before the next fixed time', async () => {
    const { create, req } = site(changed, '2026-12-31T12:00:00.000Z')
    expect(await runNewsBrief(req, 'auto', new Date('2026-12-31T14:35:00Z'))).toEqual({
      status: 'notDue',
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('still builds at the next fixed time', async () => {
    const { create, req } = site(changed, '2026-12-31T12:00:00.000Z')
    const result = await runNewsBrief(req, 'auto', new Date('2026-12-31T15:00:00Z'))
    expect(result).toMatchObject({ status: 'created', count: 1 })
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('does not block «refresh now»', async () => {
    const { req } = site(changed, '2026-12-31T12:00:00.000Z')
    const result = await runNewsBrief(req, 'manual', new Date('2026-12-31T14:35:00Z'))
    expect(result).toMatchObject({ status: 'created', count: 1 })
  })
})
