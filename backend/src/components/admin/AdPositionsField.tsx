'use client'

import { FieldDescription, useField, useFormFields } from '@payloadcms/ui'
import type { ClientField } from 'payload'

import {
  AD_PAGE_LABELS,
  AD_PAGE_MAPS,
  AD_POSITIONS,
  isAdPositionKey,
  type AdMapRow,
  type AdPage,
  type AdPositionKey,
} from '@/features/ads/lib/positions'

type AdPositionsFieldProps = {
  field: ClientField
  path: string
  readOnly?: boolean
}

/** Two small drawings of the site's pages; the admin clicks where ads go. */
export function AdPositionsField({ field, path, readOnly }: AdPositionsFieldProps) {
  const { value, setValue, showError, errorMessage, disabled } = useField<string[] | null>({ path })
  // Image sizes matter when choosing a place for a picture, not for a network.
  const showSizes = useFormFields(([fields]) => Boolean(fields?.image))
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
    const position = AD_POSITIONS[item.slot]
    return (
      <label key={index} className="cp-ad-map__slot">
        <input
          type="checkbox"
          checked={selected.includes(item.slot)}
          disabled={isDisabled}
          onChange={() => toggle(item.slot)}
        />
        <span className="cp-ad-map__copy">
          <strong>{position.label}</strong>
          <small>{position.hint}</small>
          {showSizes ? <small>المقاس المناسب: {position.bestSize}</small> : null}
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
