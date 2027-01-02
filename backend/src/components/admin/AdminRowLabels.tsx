'use client'

import { useRowLabel } from '@payloadcms/ui'

type UnknownRecord = {
  caption?: unknown
  headline?: unknown
  label?: unknown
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
