'use client'

import {
  FieldDescription,
  FieldError,
  FieldLabel,
  useField,
  useFormFields,
} from '@payloadcms/ui'
import type { ClientField } from 'payload'
import { useId } from 'react'

import { PRESETS, normalizePresetKey } from '@/design/presets'

type ColorFieldProps = {
  field: ClientField
  path: string
  readOnly?: boolean
}

/**
 * Native color picker plus a hex input for optional brand-color overrides.
 * Empty means "use the current preset's color".
 */
export function ColorField({ field, path, readOnly }: ColorFieldProps) {
  const inputId = useId()
  const { value, setValue, showError, errorMessage, disabled } = useField<
    string | null | undefined
  >({ path })
  const presetValue = useFormFields(([fields]) => fields?.preset?.value)
  const preset = PRESETS[normalizePresetKey(presetValue)]
  const fallbackColor = path.includes('secondaryColor')
    ? preset.tokens.colorAccent
    : preset.tokens.colorPrimary

  const fieldConfig = field as unknown as {
    label?: string
    required?: boolean
    admin?: { description?: string }
  }
  const description = fieldConfig.admin?.description
  const text = typeof value === 'string' ? value : ''
  const validColor = /^#[0-9a-f]{6}$/i.test(text.trim()) ? text.trim().toUpperCase() : null
  const preview = validColor ?? fallbackColor
  const isDisabled = Boolean(disabled || readOnly)
  const visibleError = showError ? errorMessage || '' : ''

  return (
    <div className={`color-field${visibleError ? ' error' : ''}`} id={`field-${path}`}>
      <FieldLabel
        htmlFor={inputId}
        label={fieldConfig.label as never}
        path={path}
        required={Boolean(fieldConfig.required)}
      />
      <div className="color-field__row">
        <input
          type="color"
          className="color-field__picker"
          value={preview}
          onChange={(event) => setValue(event.target.value.toUpperCase())}
          disabled={isDisabled}
          aria-label="اختيار اللون"
        />
        <input
          id={inputId}
          type="text"
          className="color-field__text"
          dir="ltr"
          value={text}
          placeholder={fallbackColor}
          onChange={(event) => setValue(event.target.value)}
          disabled={isDisabled}
          autoComplete="off"
          spellCheck={false}
        />
        {text && !readOnly ? (
          <button
            type="button"
            className="color-field__reset"
            onClick={() => setValue('')}
            disabled={isDisabled}
          >
            استخدام لون النمط
          </button>
        ) : null}
      </div>
      <div className="color-field__hint">
        لون النمط الحالي: <span dir="ltr">{fallbackColor}</span>
        {validColor ? ' — سيُستخدم لونك المخصص.' : ' — سيُستخدم لون النمط.'}
      </div>
      {visibleError ? (
        <FieldError message={visibleError} path={path} showError />
      ) : null}
      <FieldDescription description={description} path={path} />
    </div>
  )
}
