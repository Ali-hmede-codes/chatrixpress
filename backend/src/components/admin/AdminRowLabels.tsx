'use client'

import { useConfig, useRowLabel } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

type UnknownRecord = {
  caption?: unknown
  category?: unknown
  headline?: unknown
  id?: unknown
  label?: unknown
  layout?: unknown
  platform?: unknown
  title?: unknown
  url?: unknown
  video?: unknown
}

const PLATFORM_LABELS: Record<string, string> = {
  facebook: 'فيسبوك',
  x: 'X (تويتر)',
  telegram: 'تيليجرام',
  youtube: 'يوتيوب',
  instagram: 'إنستغرام',
  whatsapp: 'واتساب',
  linkedin: 'لينكدإن',
  tiktok: 'تيك توك',
}

const SECTION_LAYOUT_LABELS: Record<string, string> = {
  cards: 'بطاقات',
  featureListCards: 'تصميم 1',
  mixedMedia: 'تصميم 2',
  pressPanels: 'تصميم 3',
  videoMosaic: 'تصميم 4',
  documentary: 'تصميم 5',
  podcastCarousel: 'تصميم 6',
}

let categoryTitlesPromise: Promise<Record<string, string>> | undefined

function categoryTitles(apiRoute: string): Promise<Record<string, string>> {
  if (!categoryTitlesPromise) {
    categoryTitlesPromise = fetch(`${apiRoute}/categories?limit=200&depth=0&sort=title`, {
      credentials: 'include',
    })
      .then((response) => (response.ok ? response.json() : { docs: [] }))
      .then((result: { docs?: Array<{ id?: number | string; title?: string }> }) => {
        const titles: Record<string, string> = {}
        for (const doc of result.docs ?? []) {
          if (
            (typeof doc.id === 'number' || typeof doc.id === 'string') &&
            typeof doc.title === 'string' &&
            doc.title.trim()
          ) {
            titles[String(doc.id)] = doc.title.trim()
          }
        }
        return titles
      })
      .catch(() => ({}))
  }
  return categoryTitlesPromise
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function rowNumberLabel(rowNumber: number | undefined): string {
  return String((rowNumber ?? 0) + 1).padStart(2, '0')
}

export function LinkRowLabel() {
  const { data, rowNumber } = useRowLabel<UnknownRecord>()
  const label = text(data?.label)
  return (
    <span className="cp-row-label" title={label || undefined}>
      {label || `رابط ${rowNumberLabel(rowNumber)}`}
    </span>
  )
}

export function FooterColumnRowLabel() {
  const { data, rowNumber } = useRowLabel<UnknownRecord>()
  const title = text(data?.title)
  return (
    <span className="cp-row-label" title={title || undefined}>
      {title || `عمود ${rowNumberLabel(rowNumber)}`}
    </span>
  )
}

export function FooterSocialRowLabel() {
  const { data, rowNumber } = useRowLabel<UnknownRecord>()
  const platform = PLATFORM_LABELS[text(data?.platform)]
  const url = text(data?.url)
  const fallback = `رابط تواصل ${rowNumberLabel(rowNumber)}`
  return (
    <span className="cp-row-label" title={url || undefined}>
      {platform || url || fallback}
    </span>
  )
}

export function BreakingNewsRowLabel() {
  const { data, rowNumber } = useRowLabel<UnknownRecord>()
  const headline = text(data?.headline)
  return (
    <span className="cp-row-label" title={headline || undefined}>
      {headline || `خبر عاجل ${rowNumberLabel(rowNumber)}`}
    </span>
  )
}

export function StorySlideRowLabel() {
  const { data, rowNumber } = useRowLabel<UnknownRecord>()
  const caption = text(data?.caption)
  return (
    <span className="cp-row-label" title={caption || undefined}>
      {`${data?.video ? 'فيديو' : 'صورة'} ${rowNumberLabel(rowNumber)}`}
      {caption ? <span className="cp-row-label__meta"> · {caption}</span> : null}
    </span>
  )
}

export function HomepageSectionRowLabel() {
  const { data, rowNumber } = useRowLabel<UnknownRecord>()
  const { config } = useConfig()
  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')
  const [titles, setTitles] = useState<Record<string, string>>({})

  useEffect(() => {
    let active = true
    void categoryTitles(apiRoute).then((next) => {
      if (active) setTitles(next)
    })
    return () => {
      active = false
    }
  }, [apiRoute])

  const inlineCategory =
    data?.category && typeof data.category === 'object'
      ? (data.category as { id?: number | string; title?: string })
      : null
  const categoryId = inlineCategory?.id ?? data?.category
  const categoryTitle =
    text(inlineCategory?.title) ||
    (categoryId !== undefined && categoryId !== null ? titles[String(categoryId)] : '')
  const layoutLabel = SECTION_LAYOUT_LABELS[text(data?.layout)] || ''
  const automatic =
    typeof data?.id === 'string' && data.id.startsWith('auto-homepage-section-')
  const fallback = `قسم ${rowNumberLabel(rowNumber)}`
  const metaLabel = [automatic ? 'تلقائي' : '', layoutLabel].filter(Boolean).join(' · ')

  return (
    <span className="cp-row-label" title={categoryTitle || undefined}>
      {categoryTitle || fallback}
      {metaLabel ? <span className="cp-row-label__meta"> · {metaLabel}</span> : null}
    </span>
  )
}
