'use client'

import { Link } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { AD_PAGE_LABELS, AD_POSITIONS, isAdPositionKey } from '@/features/ads/lib/positions'
import { campaignStatus } from '@/features/ads/lib/slots'
import { formatDateTime } from '@/lib/format'
import { CAMPAIGN_STATUS, useNow } from './CampaignStatus'
import { ListShell, useAdminList } from './ListShell'

type CampaignItem = {
  id: number | string
  name?: string | null
  image?: number | string | { id: number | string; url?: string | null } | null
  positions?: string[] | null
  enabled?: boolean | null
  startAt?: string | null
  endAt?: string | null
}

const imageId = (image: CampaignItem['image']) =>
  image && typeof image === 'object' ? image.id : image

/** Ad cards with the picture, places, dates and whether each ad is showing now. */
export function CampaignGallery() {
  const { docs, total, adminRoute, apiRoute } = useAdminList<CampaignItem>()
  const [images, setImages] = useState<Record<string, string>>({})
  const now = useNow()
  const ids = [...new Set(docs.map((doc) => imageId(doc.image)).filter(Boolean))].join(',')

  // The list carries only image ids.
  useEffect(() => {
    if (!ids) return
    let active = true
    fetch(`${apiRoute}/campaign-images?depth=0&limit=200&where[id][in]=${ids}`, {
      credentials: 'include',
    })
      .then((response) => (response.ok ? response.json() : { docs: [] }))
      .then((result: { docs?: Array<{ id: number | string; url?: string | null }> }) => {
        if (!active) return
        setImages(
          Object.fromEntries((result.docs ?? []).map((doc) => [String(doc.id), doc.url ?? ''])),
        )
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [apiRoute, ids])

  if (docs.length === 0) return null
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

  return (
    <ListShell summary={`الإعلانات: ${total}`}>
      {docs.map((doc) => {
        const name = doc.name?.trim() || 'إعلان'
        const source = images[String(imageId(doc.image))]
        const status = now === null ? null : CAMPAIGN_STATUS[campaignStatus(doc, now)]
        const places = (doc.positions ?? [])
          .filter(isAdPositionKey)
          .map((key) => `${AD_PAGE_LABELS[AD_POSITIONS[key].page]}: ${AD_POSITIONS[key].label}`)
        return (
          <Link
            key={doc.id}
            aria-label={`تعديل الإعلان: ${name}`}
            className="cp-tile"
            href={`${adminRoute}/collections/campaigns/${encodeURIComponent(String(doc.id))}`}
            prefetch={false}
          >
            <span className="cp-tile__media cp-tile__media--ad">
              {source ? <img alt="" decoding="async" loading="lazy" src={source} /> : null}
            </span>
            <span className="cp-tile__body">
              <span className="cp-card__heading">
                <strong title={name}>{name}</strong>
                {status ? <span className={`cp-badge ${status.badge}`}>{status.label}</span> : null}
              </span>
              {doc.startAt && doc.endAt && now !== null ? (
                <span className="cp-card__line">
                  من {formatDateTime(doc.startAt, timeZone)} إلى {formatDateTime(doc.endAt, timeZone)}
                </span>
              ) : null}
              <span className="cp-card__line">{places.join('، ')}</span>
            </span>
          </Link>
        )
      })}
    </ListShell>
  )
}
