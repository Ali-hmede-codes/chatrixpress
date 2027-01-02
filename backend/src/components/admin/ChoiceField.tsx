'use client'

import { FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui'
import { Check } from 'lucide-react'
import type { SelectFieldClientProps } from 'payload'
import { useId } from 'react'

import type { ChoiceKind } from './field-components'
import { LayoutSketch } from './LayoutSketch'

type ChoiceFieldProps = SelectFieldClientProps & { kind: ChoiceKind }

/**
 * A select shown as options to tap: small drawings of the result, or plain
 * buttons for `text`. Saves the same value as Payload's dropdown.
 */
export function ChoiceField({ field, kind, path: pathFromProps, readOnly }: ChoiceFieldProps) {
  const name = useId()
  // Inside a list, the path changes when rows move (see Payload's useField).
  const { path, value, setValue, showError, errorMessage, disabled } = useField<string>({
    potentiallyStalePath: pathFromProps,
  })
  const locked = Boolean(readOnly || disabled)

  return (
    <div className={`field-type cp-choice${showError ? ' error' : ''}`} id={`field-${path}`}>
      <FieldLabel as="span" label={field.label} path={path} />
      <div
        className={`cp-choice__options cp-choice__options--${kind === 'text' ? 'text' : 'picture'}`}
        role="radiogroup"
        aria-label={typeof field.label === 'string' ? field.label : undefined}
      >
        {field.options.map((option) => {
          const optionValue = typeof option === 'string' ? option : option.value
          const label = typeof option === 'string' ? option : String(option.label)
          const checked = value === optionValue
          return (
            <label key={optionValue} className="cp-choice__option">
              <input
                type="radio"
                name={name}
                value={optionValue}
                checked={checked}
                disabled={locked}
                onChange={() => setValue(optionValue)}
              />
              <LayoutSketch kind={kind} value={optionValue} />
              <span className="cp-choice__label">
                {checked ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : null}
                {label}
              </span>
            </label>
          )
        })}
      </div>
      {showError && errorMessage ? (
        <FieldError message={errorMessage} path={path} showError />
      ) : null}
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
