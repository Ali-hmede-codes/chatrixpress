import { describe, expect, it } from 'vitest'

import {
  autoSeoMetaForArticle,
  mergeAutoSeoMeta,
  type AutoSeoMeta,
} from '../../src/lib/seo/autoMeta'
import { formatSeoKeywords, parseSeoKeywords } from '../../src/lib/seo/keywords'

const previousAuto: AutoSeoMeta = {
  title: 'عنوان قديم',
  description: 'ملخص قديم',
  keywords: 'اقتصاد, سياسة',
  image: 3,
}

const currentAuto: AutoSeoMeta = {
  title: 'عنوان جديد',
  description: 'ملخص جديد',
  keywords: 'ثقافة, رياضة',
  image: 4,
}

describe('SEO meta keywords', () => {
  it('parses comma/Arabic-comma lists, strips hashtags, and dedupes', () => {
    expect(
      parseSeoKeywords('اقتصاد، سياسة, #اقتصاد\nثقافة; رياضة'),
    ).toEqual(['اقتصاد', 'سياسة', 'ثقافة', 'رياضة'])
    expect(formatSeoKeywords(['اقتصاد', '#سياسة', 'اقتصاد'])).toBe(
      'اقتصاد, سياسة',
    )
  })
})

describe('automatic article SEO metadata', () => {
  it('derives title, truncated description, tag keywords and cover image', () => {
    const auto = autoSeoMetaForArticle({
      title: 'عنوان   الخبر',
      excerpt: 'ملخص ' + 'طويل '.repeat(60),
      tagTitles: ['اقتصاد', 'سياسة'],
      coverImage: { id: 9 },
    })
    expect(auto.title).toBe('عنوان الخبر')
    expect(auto.description.length).toBeLessThanOrEqual(160)
    expect(auto.description.endsWith('…')).toBe(true)
    expect(auto.keywords).toBe('اقتصاد, سياسة')
    expect(auto.image).toBe(9)
  })

  it('fills empty fields on create while preserving explicit overrides', () => {
    const filled = mergeAutoSeoMeta({
      operation: 'create',
      previousMeta: {},
      incomingMeta: {},
      previousAuto,
      currentAuto,
    })
    expect(filled).toMatchObject({
      title: 'عنوان جديد',
      description: 'ملخص جديد',
      keywords: 'ثقافة, رياضة',
      image: 4,
    })

    const custom = mergeAutoSeoMeta({
      operation: 'create',
      previousMeta: {},
      incomingMeta: {
        title: 'عنوان SEO مخصص',
        description: 'وصف مخصص',
        keywords: 'كلمة مخصصة',
        image: 8,
      },
      previousAuto,
      currentAuto,
    })
    expect(custom).toMatchObject({
      title: 'عنوان SEO مخصص',
      description: 'وصف مخصص',
      keywords: 'كلمة مخصصة',
      image: 8,
    })
  })

  it('syncs untouched automatic fields and keeps custom fields after source changes', () => {
    const synced = mergeAutoSeoMeta({
      operation: 'update',
      previousMeta: previousAuto,
      incomingMeta: previousAuto,
      previousAuto,
      currentAuto,
    })
    expect(synced).toMatchObject({
      title: 'عنوان جديد',
      description: 'ملخص جديد',
      keywords: 'ثقافة, رياضة',
      image: 4,
    })

    const custom = mergeAutoSeoMeta({
      operation: 'update',
      previousMeta: {
        title: 'عنوان SEO مخصص',
        description: 'وصف SEO مخصص',
        keywords: 'كلمة خاصة',
        image: 8,
      },
      incomingMeta: {
        title: 'عنوان SEO مخصص',
        description: 'وصف SEO مخصص',
        keywords: 'كلمة خاصة',
        image: 8,
      },
      previousAuto,
      currentAuto,
    })
    expect(custom).toMatchObject({
      title: 'عنوان SEO مخصص',
      description: 'وصف SEO مخصص',
      keywords: 'كلمة خاصة',
      image: 8,
    })
  })

  it('returns cleared fields to automatic values and fills legacy blanks', () => {
    const cleared = mergeAutoSeoMeta({
      operation: 'update',
      previousMeta: {
        title: 'عنوان SEO مخصص',
        description: 'وصف SEO مخصص',
        keywords: 'كلمة خاصة',
        image: 8,
      },
      incomingMeta: { title: '', description: '', keywords: '', image: null },
      previousAuto,
      currentAuto,
    })
    expect(cleared).toMatchObject({
      title: 'عنوان جديد',
      description: 'ملخص جديد',
      keywords: 'ثقافة, رياضة',
      image: 4,
    })

    const legacy = mergeAutoSeoMeta({
      operation: 'update',
      previousMeta: { title: null, description: null, keywords: null, image: null },
      incomingMeta: { title: null, description: null, keywords: null, image: null },
      previousAuto,
      currentAuto,
    })
    expect(legacy).toMatchObject({
      title: 'عنوان جديد',
      description: 'ملخص جديد',
      keywords: 'ثقافة, رياضة',
      image: 4,
    })
  })
})
