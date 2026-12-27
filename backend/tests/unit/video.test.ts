import { describe, expect, it } from 'vitest'

import { formatVideoTime, hasVideoUrl, parseVideoUrl } from '../../src/lib/video'

describe('article video URLs', () => {
  it('parses standard YouTube links with a privacy-enhanced embed URL', () => {
    const video = parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(video).toMatchObject({
      provider: 'youtube',
      id: 'dQw4w9WgXcQ',
      watchUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    })
    expect(video?.embedUrl).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ')
  })

  it('parses YouTube short links, Shorts, embeds, and live URLs', () => {
    for (const url of [
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
    ]) {
      expect(parseVideoUrl(url)?.provider, url).toBe('youtube')
      expect(parseVideoUrl(url)?.id, url).toBe('dQw4w9WgXcQ')
    }
  })

  it('parses Vimeo links and uses the DNT player', () => {
    const video = parseVideoUrl('https://vimeo.com/76979871')
    expect(video).toMatchObject({
      provider: 'vimeo',
      id: '76979871',
      watchUrl: 'https://vimeo.com/76979871',
    })
    expect(video?.embedUrl).toContain('player.vimeo.com/video/76979871')
    expect(video?.embedUrl).toContain('dnt=1')
    expect(parseVideoUrl('https://player.vimeo.com/video/76979871')?.id).toBe('76979871')
  })

  it('accepts direct HTTPS MP4, WebM, and Ogg sources', () => {
    expect(parseVideoUrl('https://cdn.example.com/news/report.mp4')).toMatchObject({
      provider: 'direct',
      mimeType: 'video/mp4',
    })
    expect(parseVideoUrl('https://cdn.example.com/news/report.webm')?.mimeType).toBe(
      'video/webm',
    )
    expect(parseVideoUrl('https://cdn.example.com/news/report.ogv')?.mimeType).toBe('video/ogg')
  })

  it('rejects unsafe protocols, credentials, and non-video URLs', () => {
    for (const value of [
      'javascript:alert(1)',
      'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://user:pass@cdn.example.com/report.mp4',
      'https://example.com/article',
      'https://www.youtube.com/watch?v=bad',
      'https://vimeo.com/about',
      'not a url',
      '',
      null,
    ]) {
      expect(parseVideoUrl(value), String(value)).toBeNull()
      expect(hasVideoUrl(value), String(value)).toBe(false)
    }
  })

})

describe('formatVideoTime', () => {
  it('formats short, long and hour-length positions', () => {
    expect(formatVideoTime(7.9)).toBe('0:07')
    expect(formatVideoTime(725)).toBe('12:05')
    expect(formatVideoTime(3729)).toBe('1:02:09')
  })

  it('reads unknown lengths as zero', () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -3]) {
      expect(formatVideoTime(value)).toBe('0:00')
    }
  })
})
