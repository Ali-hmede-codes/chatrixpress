import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import {
  MEDIA_MAX_UPLOAD_BYTES,
  collectMediaUrls,
  inspectImageBuffer,
  mediaResponseCacheHeaders,
  normalizeMediaUrls,
} from '../../src/lib/media'

async function makeImage(format: 'jpeg' | 'png' | 'webp' | 'avif', width = 400, height = 300) {
  return sharp({ create: { width, height, channels: 3, background: { r: 10, g: 20, b: 30 } } })
    .toFormat(format)
    .toBuffer()
}

describe('inspectImageBuffer', () => {
  it('accepts JPEG, PNG, WebP and AVIF images within limits', async () => {
    for (const format of ['jpeg', 'png', 'webp', 'avif'] as const) {
      const buf = await makeImage(format)
      const res = await inspectImageBuffer(buf)
      expect(res.ok, `expected ${format} to be accepted: ${JSON.stringify(res)}`).toBe(true)
      if (res.ok) {
        expect(res.format).toBe(format)
        expect(res.width).toBe(400)
        expect(res.height).toBe(300)
      }
    }
  })

  it('rejects unsupported formats (SVG, GIF) and fake images', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300"/></svg>')
    expect(await inspectImageBuffer(svg)).toMatchObject({ ok: false, code: 'UNSUPPORTED_FORMAT' })
    const gif = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#fff' } }).gif().toBuffer()
    expect(await inspectImageBuffer(gif)).toMatchObject({ ok: false, code: 'UNSUPPORTED_FORMAT' })
    expect(await inspectImageBuffer(Buffer.from('<html>not an image</html>'))).toMatchObject({
      ok: false,
      code: 'UNREADABLE',
    })
    expect(await inspectImageBuffer(Buffer.alloc(0))).toMatchObject({ ok: false, code: 'UNREADABLE' })
  })

  it('rejects images smaller than 200px or larger than 10000px', async () => {
    const small = await makeImage('png', 199, 400)
    expect(await inspectImageBuffer(small)).toMatchObject({ ok: false, code: 'TOO_SMALL' })
    const wide = await makeImage('png', 10001, 200)
    expect(await inspectImageBuffer(wide)).toMatchObject({ ok: false, code: 'TOO_LARGE_DIMENSIONS' })
  })

  it('rejects files over 10 MiB', async () => {
    const fake = Buffer.alloc(MEDIA_MAX_UPLOAD_BYTES + 1)
    expect(await inspectImageBuffer(fake)).toMatchObject({ ok: false, code: 'TOO_LARGE' })
  })
})

describe('media URL helpers', () => {
  it('normalizes absolute file and size URLs to root-relative', () => {
    const doc = normalizeMediaUrls({
      url: 'https://example.com/api/media/file/a.jpg',
      thumbnailURL: 'https://example.com/api/media/file/a-300x200.jpg',
      sizes: {
        og: { url: 'https://example.com/api/media/file/a-1200x630.jpg', width: 1200, height: 630 },
        small: { url: '/api/media/file/a-600x400.jpg', width: 600, height: 400 },
      },
    })
    expect(doc.url).toBe('/api/media/file/a.jpg')
    expect(doc.thumbnailURL).toBe('/api/media/file/a-300x200.jpg')
    expect(doc.sizes?.og?.url).toBe('/api/media/file/a-1200x630.jpg')
    expect(doc.sizes?.small?.url).toBe('/api/media/file/a-600x400.jpg')
  })

  it('collects unique original and generated URLs', () => {
    const urls = collectMediaUrls({
      url: 'https://example.com/api/media/file/a.jpg',
      sizes: {
        og: { url: 'https://example.com/api/media/file/a-og.jpg' },
        small: { url: '/api/media/file/a-small.jpg' },
        duplicate: { url: '/api/media/file/a.jpg' },
      },
    })
    expect(urls.sort()).toEqual([
      '/api/media/file/a-og.jpg',
      '/api/media/file/a-small.jpg',
      '/api/media/file/a.jpg',
    ])
    expect(collectMediaUrls(null)).toEqual([])
  })

  it('sets media cache and security headers', () => {
    const headers = mediaResponseCacheHeaders(new Headers())
    expect(headers.get('Cache-Control')).toBe(
      'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400',
    )
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
  })
})
