'use client'

import { FieldDescription, useDocumentInfo, useField } from '@payloadcms/ui'
import type { ClientField } from 'payload'
import { useEffect, useState } from 'react'

import {
  AD_PAGE_LABELS,
  AD_PAGE_MAPS,
  AD_POSITIONS,
  isAdPositionKey,
  type AdMapRow,
  type AdPage,
  type AdPosition,
  type AdPositionKey,
} from '@/features/ads/lib/positions'
import { takenPositions } from '@/features/ads/lib/slots'
import { formatDateTime } from '@/lib/format'

import { useNow } from './CampaignStatus'

type AdPositionsFieldProps = {
  field: ClientField
  path: string
  readOnly?: boolean
}

type HeldAd = { id: number | string; name: string; endAt: string; positions: string[] }

/** Ads that have not ended, asked again when the admin comes back to this tab. */
function useCurrentAds(active: boolean): HeldAd[] {
  const [ads, setAds] = useState<HeldAd[]>([])
  useEffect(() => {
    if (!active) return
    const load = async () => {
      const query = new URLSearchParams({
        depth: '0',
        pagination: 'false',
        'where[endAt][greater_than]': new Date().toISOString(),
      })
      try {
        const response = await fetch(`/api/campaigns?${query}`, { credentials: 'include' })
        if (response.ok) setAds((await response.json()).docs)
      } catch {
        // The server checks again when the ad is saved.
      }
    }
    void load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [active])
  return ads
}

/** Two small drawings of the site's pages; the admin clicks where ads go. */
export function AdPositionsField({ field, path, readOnly }: AdPositionsFieldProps) {
  const { value, setValue, showError, errorMessage, disabled } = useField<string[] | null>({ path })
  const { collectionSlug, id } = useDocumentInfo()
  // Sizes and reserved places matter for the site's own ads, not for a network.
  const isOwnAd = collectionSlug === 'campaigns'
  const ads = useCurrentAds(isOwnAd)
  const now = useNow()
  const taken = now === null ? {} : takenPositions(ads, now, id)
  const config = field as { label?: string; required?: boolean; admin?: { description?: string } }
  const selected = Array.isArray(value) ? value.filter(isAdPositionKey) : []
  const isDisabled = Boolean(disabled || readOnly)

  function toggle(key: AdPositionKey) {
    setValue(selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key])
  }

  function row(item: AdMapRow, index: number) {
    if ('block' in item) {
      return (
        <span
          key={index}
          className={`cp-ad-map__block${item.tall ? ' cp-ad-map__block--tall' : ''}`}
          aria-hidden="true"
        >
          {item.block}
        </span>
      )
    }
    const position: AdPosition = AD_POSITIONS[item.slot]
    const isSelected = selected.includes(item.slot)
    const holder = taken[item.slot]
    return (
      <label
        key={index}
        className={`cp-ad-map__slot${holder && !isSelected ? ' cp-ad-map__slot--taken' : ''}`}
      >
        <input
          type="checkbox"
          checked={isSelected}
          disabled={isDisabled || Boolean(holder && !isSelected)}
          onChange={() => toggle(item.slot)}
        />
        <span className="cp-ad-map__copy">
          <strong>{position.label}</strong>
          <small>{position.hint}</small>
          {isOwnAd ? <small>المقاس المناسب: {position.bestSize}</small> : null}
          {isOwnAd && position.inPanel ? <small>يظهر أيضًا في نافذة المقال السريعة</small> : null}
          {holder ? (
            <small className="cp-ad-map__holder">
              محجوز لإعلان «<bdi>{holder.name}</bdi>» حتى{' '}
              {formatDateTime(holder.endAt, Intl.DateTimeFormat().resolvedOptions().timeZone)}
            </small>
          ) : null}
        </span>
      </label>
    )
  }

  return (
    <fieldset className={`cp-ad-positions${showError ? ' error' : ''}`} id={`field-${path}`}>
      <legend>
        {config.label}
        {config.required ? <span className="required"> *</span> : null}
      </legend>
      <FieldDescription description={config.admin?.description} path={path} />
      {showError ? (
        <p className="cp-ad-positions__error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      <div className="cp-ad-maps">
        {(Object.keys(AD_PAGE_MAPS) as AdPage[]).map((page) => {
          const map = AD_PAGE_MAPS[page]
          return (
            <div className="cp-ad-map" role="group" aria-label={AD_PAGE_LABELS[page]} key={page}>
              <p className="cp-ad-map__title">{AD_PAGE_LABELS[page]}</p>
              <div className={`cp-ad-map__page${map.side ? ' cp-ad-map__page--side' : ''}`}>
                <div className="cp-ad-map__column">{map.main.map(row)}</div>
                {map.side ? <div className="cp-ad-map__column">{map.side.map(row)}</div> : null}
              </div>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
