import { describe, expect, it } from 'vitest'

import {
  articleHasVideo,
  parseUploadedVideo,
  videoMimeTypeFromName,
} from '../../src/lib/video'
import { inspectVideoBuffer } from '../../src/lib/videoUpload'

function mp4Header(brand = 'isom'): Buffer {
  return Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x20]),
    Buffer.from('ftyp', 'ascii'),
    Buffer.from(brand, 'ascii'),
    Buffer.alloc(16),
  ])
}

describe('uploaded video validation', () => {
  it('accepts MP4, WebM, and Ogg Theora signatures', () => {
    expect(inspectVideoBuffer(mp4Header())).toMatchObject({
      ok: true,
      mimeType: 'video/mp4',
      extension: 'mp4',
    })

    const webm = Buffer.concat([
      Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
      Buffer.from('webm', 'ascii'),
      Buffer.alloc(16),
    ])
    expect(inspectVideoBuffer(webm)).toMatchObject({
      ok: true,
      mimeType: 'video/webm',
    })

    const ogg = Buffer.concat([
      Buffer.from('OggS', 'ascii'),
      Buffer.from('\u0000\u0002', 'binary'),
      Buffer.from('theora', 'ascii'),
      Buffer.alloc(16),
    ])
    expect(inspectVideoBuffer(ogg)).toMatchObject({
      ok: true,
      mimeType: 'video/ogg',
    })
  })

  it('rejects QuickTime, audio-only M4A, Ogg audio, empty, and oversized buffers', () => {
    expect(inspectVideoBuffer(mp4Header('qt  ')).ok).toBe(false)
    expect(inspectVideoBuffer(mp4Header('M4A ')).ok).toBe(false)
    expect(inspectVideoBuffer(Buffer.from('not a video')).ok).toBe(false)
    expect(inspectVideoBuffer(Buffer.alloc(0)).ok).toBe(false)
    expect(inspectVideoBuffer(mp4Header(), 200 * 1024 * 1024 + 1).ok).toBe(false)

    const oggAudio = Buffer.concat([
      Buffer.from('OggS', 'ascii'),
      Buffer.from('\u0000\u0002', 'binary'),
      Buffer.from('vorbis', 'ascii'),
      Buffer.alloc(16),
    ])
    expect(inspectVideoBuffer(oggAudio).ok).toBe(false)
  })
})

describe('uploaded video document parsing', () => {
  it('parses a populated videos document into a direct player source', () => {
    expect(
      parseUploadedVideo({
        id: 4,
        url: 'http://localhost:3000/api/videos/file/report.mp4',
        filename: 'report.mp4',
        mimeType: 'video/mp4',
      }),
    ).toMatchObject({
      provider: 'direct',
      sourceUrl: '/api/videos/file/report.mp4',
      mimeType: 'video/mp4',
    })
  })

  it('falls back to the filename when the stored MIME type is missing', () => {
    expect(
      parseUploadedVideo({ url: '/api/videos/file/clip.webm', filename: 'clip.webm' })
        ?.mimeType,
    ).toBe('video/webm')
  })

  it('ignores bare ids, audio or unknown files', () => {
    expect(parseUploadedVideo(12)).toBeNull()
    expect(parseUploadedVideo({ id: 3 })).toBeNull()
    expect(parseUploadedVideo({ url: '/api/videos/file/audio.mp3' })).toBeNull()
    expect(videoMimeTypeFromName('https://cdn.example.com/clip.OGV?x=1')).toBe(
      'video/ogg',
    )
  })

  it('detects uploaded or linked article video', () => {
    expect(articleHasVideo({ videoUrl: 'https://youtu.be/dQw4w9WgXcQ' })).toBe(true)
    expect(
      articleHasVideo({ videoFile: { url: '/api/videos/file/a.mp4', mimeType: 'video/mp4' } }),
    ).toBe(true)
    expect(articleHasVideo({ videoUrl: '', videoFile: 5 })).toBe(false)
    expect(
      articleHasVideo({
        content: {
          root: {
            children: [
              {
                type: 'block',
                fields: {
                  blockType: 'videoEmbed',
                  video: { url: '/api/videos/file/inline.mp4', mimeType: 'video/mp4' },
                },
              },
            ],
          },
        },
      }),
    ).toBe(true)
    expect(
      articleHasVideo({
        content: {
          root: {
            children: [
              {
                type: 'block',
                fields: { blockType: 'videoEmbed', url: 'https://youtu.be/dQw4w9WgXcQ' },
              },
            ],
          },
        },
      }),
    ).toBe(true)
    expect(
      articleHasVideo({
        content: { root: { children: [{ type: 'paragraph', children: [] }] } },
      }),
    ).toBe(false)
  })
})
