import { describe, expect, it } from 'vitest'

import { homeUntil, isOnHomepage } from '../../src/features/stories/lib/story'
import { readStorySlides, toStoryView } from '../../src/features/stories/lib/view'

const START = '2027-01-01T10:00:00.000Z'
const image = {
  id: 1,
  url: '/api/media/file/a.jpg',
  alt: 'وصف',
  width: 1080,
  height: 1920,
  sizes: { thumbnail: { url: '/api/media/file/a-300.jpg', width: 300, height: 533 } },
}
const video = { id: 2, url: 'http://localhost:3000/api/videos/file/b.mp4', mimeType: 'video/mp4' }

describe('homepage time', () => {
  it('adds the chosen duration and has no end for «always»', () => {
    expect(homeUntil(START, '24h')).toBe('2027-01-02T10:00:00.000Z')
    expect(homeUntil(START, '7d')).toBe('2027-01-08T10:00:00.000Z')
    expect(homeUntil(START, 'always')).toBeNull()
    expect(homeUntil(START, 'toString')).toBe('2027-01-02T10:00:00.000Z')
  })

  it('hides a story the moment its time ends', () => {
    const story = { homeDuration: '24h', homeUntil: homeUntil(START, '24h') }
    expect(isOnHomepage(story, new Date('2027-01-02T09:59:59Z'))).toBe(true)
    expect(isOnHomepage(story, new Date('2027-01-02T10:00:00Z'))).toBe(false)
    expect(isOnHomepage({ homeDuration: 'always', homeUntil: null }, new Date())).toBe(true)
    expect(isOnHomepage({ homeDuration: '24h', homeUntil: null }, new Date())).toBe(false)
  })
})

describe('story view', () => {
  it('keeps pictures and videos, and drops slides whose file is gone', () => {
    const slides = readStorySlides([
      { id: 'a', image, caption: '  نص  ', url: '/article/5' },
      { id: 'b', image: null, video, url: 'javascript:alert(1)' },
      { id: 'c', image: null, video: null, caption: 'بلا ملف' },
      { id: 'd', image: 9 },
    ])
    expect(slides.map((slide) => slide.id)).toEqual(['a', 'b'])
    expect(slides[0]).toMatchObject({ caption: 'نص', url: '/article/5', video: null })
    expect(slides[1]).toMatchObject({ url: null, image: null, video: '/api/videos/file/b.mp4' })
  })

  it('never shows the cropped «og» copy of a tall picture', () => {
    const tall = {
      ...image,
      sizes: {
        medium: { url: '/api/media/file/a-900.jpg', width: 900, height: 1600 },
        og: { url: '/api/media/file/a-og.jpg', width: 1200, height: 630 },
      },
    }
    expect(readStorySlides([{ image: tall }])[0].image?.src).toBe('/api/media/file/a-900.jpg')
  })

  it('uses the chosen cover, then the first picture', () => {
    const extra = { time: '', author: null }
    const doc = { id: 7, title: ' عنوان ', publishedAt: START, slides: [{ id: 'b', video }, { id: 'a', image }] }
    expect(toStoryView(doc, extra)).toMatchObject({
      id: '7',
      title: 'عنوان',
      seenKey: `7:${START}`,
      square: { src: '/api/media/file/a-300.jpg' },
    })
    const cover = { ...image, url: '/api/media/file/cover.jpg', sizes: {} }
    expect(toStoryView({ ...doc, cover }, extra)?.square?.src).toBe('/api/media/file/cover.jpg')
    expect(toStoryView({ ...doc, slides: [] }, extra)).toBeNull()
  })
})
