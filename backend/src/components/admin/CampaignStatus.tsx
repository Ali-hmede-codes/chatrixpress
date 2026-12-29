'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { campaignStatus, type CampaignStatus } from '@/features/ads/lib/slots'
import { formatDateTime } from '@/lib/format'

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; badge: string }> = {
  live: { label: 'يعمل الآن', badge: 'cp-badge--success' },
  scheduled: { label: 'مجدول', badge: 'cp-badge--primary' },
  ended: { label: 'انتهى', badge: '' },
  paused: { label: 'متوقف', badge: 'cp-badge--warning' },
}

/** The current time, refreshed while the page is open; null until mounted. */
export function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 15_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** One line above the form: is this ad showing right now? */
export function CampaignStatusBanner() {
  const { enabled, startAt, endAt } = useFormFields(([fields]) => ({
    enabled: fields?.enabled?.value,
    startAt: fields?.startAt?.value,
    endAt: fields?.endAt?.value,
  }))
  const now = useNow()
  if (now === null || !startAt || !endAt) return null

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const status = campaignStatus({ enabled, startAt, endAt }, now)
  const text = {
    live: `يظهر للزوار حتى ${formatDateTime(endAt, timeZone)}`,
    scheduled: `سيظهر وحده في ${formatDateTime(startAt, timeZone)}`,
    ended: `اختفى وحده في ${formatDateTime(endAt, timeZone)}. لإعادته غيّر وقت الانتهاء`,
    paused: 'مخفي. فعّله من آخر الصفحة ليظهر',
  }[status]

  return (
    <p className="cp-ad-status" role="status">
      <span className={`cp-badge ${CAMPAIGN_STATUS[status].badge}`}>
        {CAMPAIGN_STATUS[status].label}
      </span>
      <span>{text}</span>
      <small>حسب البيانات أدناه بعد حفظها.</small>
    </p>
  )
}
