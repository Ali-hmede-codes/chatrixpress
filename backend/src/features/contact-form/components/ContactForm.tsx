'use client'

import { useRef, useState, type FormEvent } from 'react'

export type ContactFormField = {
  blockType: string
  name: string
  label: string
  required: boolean
  options: Array<{ label: string; value: string }>
}

export type ContactFormProps = {
  formId: string | number
  title: string
  fields: ContactFormField[]
  submitLabel: string
  successMessage: string
}

type FieldValue = string | boolean
type FieldErrors = Record<string, string>
type ApiPayload = { ok?: boolean; errors?: unknown; message?: unknown }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NUMBER_PATTERN = /^-?\d+(?:\.\d+)?$/

function initialValues(fields: ContactFormField[]): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {}
  for (const field of fields) {
    out[field.name] = field.blockType === 'checkbox' ? false : ''
  }
  return out
}

function validateClient(
  fields: ContactFormField[],
  values: Record<string, FieldValue>,
): FieldErrors {
  const errors: FieldErrors = {}
  for (const field of fields) {
    const raw = values[field.name]
    if (field.blockType === 'checkbox') {
      if (field.required && raw !== true) {
        errors[field.name] = `يجب تحديد الموافقة على «${field.label}».`
      }
      continue
    }
    const value = String(raw ?? '').trim()
    if (!value) {
      if (field.required) errors[field.name] = `الحقل «${field.label}» مطلوب.`
      continue
    }
    switch (field.blockType) {
      case 'email':
        if (!EMAIL_PATTERN.test(value)) {
          errors[field.name] = `أدخل بريدًا إلكترونيًا صالحًا في الحقل «${field.label}».`
        }
        break
      case 'number':
        if (!NUMBER_PATTERN.test(value)) {
          errors[field.name] = `الحقل «${field.label}» يجب أن يكون رقمًا صالحًا.`
        }
        break
      case 'select':
      case 'radio':
        if (!field.options.some((option) => option.value === value)) {
          errors[field.name] = `اختر قيمة صالحة للحقل «${field.label}».`
        }
        break
      default:
        break
    }
  }
  return errors
}

function buildSubmissionData(
  fields: ContactFormField[],
  values: Record<string, FieldValue>,
): Array<{ field: string; value: string }> {
  return fields.map((field) => {
    const raw = values[field.name]
    if (field.blockType === 'checkbox') {
      return { field: field.name, value: raw === true ? 'true' : 'false' }
    }
    return { field: field.name, value: String(raw ?? '').trim() }
  })
}

function fieldInputType(blockType: string): string {
  switch (blockType) {
    case 'email':
      return 'email'
    case 'number':
      return 'text'
    case 'date':
      return 'date'
    default:
      return 'text'
  }
}

/** Accessible RTL contact form renderer (docs/06 4.8, docs/11 4.6). */
export function ContactForm({
  formId,
  title,
  fields,
  submitLabel,
  successMessage,
}: ContactFormProps) {
  const [values, setValues] = useState<Record<string, FieldValue>>(() => initialValues(fields))
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formErrors, setFormErrors] = useState<string[]>([])
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [serverMessage, setServerMessage] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)

  const setValue = (name: string, value: FieldValue) => {
    setValues((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => {
      if (!(name in prev)) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  const focusField = (name: string) => {
    const form = formRef.current
    if (!form) return
    const escaped = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    const element = form.querySelector<HTMLElement>(
      `input[name="${escaped}"], textarea[name="${escaped}"], select[name="${escaped}"]`,
    )
    element?.focus()
  }

  const focusSummary = () => {
    requestAnimationFrame(() => summaryRef.current?.focus())
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (status === 'submitting') return

    setServerMessage('')
    const clientErrors = validateClient(fields, values)
    setFieldErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) {
      setStatus('idle')
      setFormErrors([])
      const firstErrorField = fields.find((field) => clientErrors[field.name])
      if (firstErrorField) focusField(firstErrorField.name)
      return
    }

    setStatus('submitting')
    setFormErrors([])

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId,
          submissionData: buildSubmissionData(fields, values),
        }),
      })

      let payload: ApiPayload | null = null
      try {
        payload = (await response.json()) as ApiPayload
      } catch {
        payload = null
      }

      if (response.ok && payload?.ok) {
        setStatus('success')
        setServerMessage(
          typeof payload.message === 'string' && payload.message.trim()
            ? payload.message.trim()
            : successMessage,
        )
        setValues(initialValues(fields))
        return
      }

      const errors =
        payload && Array.isArray(payload.errors)
          ? payload.errors.filter((entry): entry is string => typeof entry === 'string')
          : []

      if (response.status === 429) {
        setFormErrors(['تم استلام طلبات كثيرة. حاول بعد قليل.'])
      } else if (errors.length > 0) {
        setFormErrors(errors)
      } else {
        setFormErrors(['تعذّر إرسال النموذج حالياً. حاول مرة أخرى بعد قليل.'])
      }
      setStatus('error')
      focusSummary()
    } catch {
      setStatus('error')
      setFormErrors(['تعذّر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.'])
      focusSummary()
    }
  }

  const fieldId = (name: string) => `form-${String(formId)}-field-${name}`
  const errorId = (name: string) => `${fieldId(name)}-error`

  const renderControl = (field: ContactFormField) => {
    const id = fieldId(field.name)
    const invalid = Boolean(fieldErrors[field.name])
    const describedBy = invalid ? errorId(field.name) : undefined
    const common = {
      id,
      name: field.name,
      'aria-invalid': invalid || undefined,
      'aria-describedby': describedBy,
      'aria-required': field.required || undefined,
      required: field.required,
      className: 'input',
    }

    if (field.blockType === 'textarea') {
      return (
        <textarea
          {...common}
          className="textarea"
          rows={6}
          dir="auto"
          value={String(values[field.name] ?? '')}
          onChange={(event) => setValue(field.name, event.target.value)}
          aria-describedby={describedBy}
        />
      )
    }

    if (field.blockType === 'select') {
      return (
        <select
          {...common}
          className="select"
          value={String(values[field.name] ?? '')}
          onChange={(event) => setValue(field.name, event.target.value)}
        >
          <option value="">اختر…</option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )
    }

    if (field.blockType === 'radio') {
      return (
        <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
          {field.options.map((option, index) => (
            <label key={option.value} className="inline-flex items-center gap-2">
              <input
                id={index === 0 ? id : `${id}-${index}`}
                type="radio"
                name={field.name}
                value={option.value}
                checked={String(values[field.name] ?? '') === option.value}
                onChange={(event) => setValue(field.name, event.target.value)}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                required={field.required}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      )
    }

    if (field.blockType === 'checkbox') {
      return (
        <div className="form-checkbox-row">
          <input
            id={id}
            name={field.name}
            type="checkbox"
            checked={values[field.name] === true}
            onChange={(event) => setValue(field.name, event.target.checked)}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-required={field.required || undefined}
            required={field.required}
          />
          <label htmlFor={id} className="field-label font-normal">
            {field.label}
            {field.required ? (
              <span className="field-required" aria-hidden="true">
                {' '}
                *
              </span>
            ) : null}
          </label>
        </div>
      )
    }

    const isEmail = field.blockType === 'email'
    const isNumber = field.blockType === 'number'
    return (
      <input
        {...common}
        type={fieldInputType(field.blockType)}
        inputMode={isNumber ? 'decimal' : isEmail ? 'email' : undefined}
        autoComplete={
          isEmail ? 'email' : field.name === 'name' ? 'name' : undefined
        }
        dir={isEmail || isNumber || field.blockType === 'date' ? 'ltr' : 'auto'}
        value={String(values[field.name] ?? '')}
        onChange={(event) => setValue(field.name, event.target.value)}
        aria-describedby={describedBy}
      />
    )
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      className="form-shell surface-panel p-5 md:p-6"
      aria-label={title}
    >
      <h2 className="text-xl font-extrabold">{title}</h2>

      {status === 'success' ? (
        <div className="form-status form-status-success" role="status" aria-live="polite">
          <p className="font-bold">تم إرسال الرسالة</p>
          <p className="mt-1">{serverMessage || successMessage}</p>
        </div>
      ) : null}

      {formErrors.length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          className="form-status form-status-error"
          role="alert"
        >
          <p className="font-bold">تعذّر إرسال النموذج</p>
          <ul className="form-error-list">
            {formErrors.map((message, index) => (
              <li key={`${index}-${message}`}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="form-grid">
        {fields.map((field) => {
          const error = fieldErrors[field.name]
          if (field.blockType === 'checkbox') {
            return (
              <div key={field.name} className="field">
                {renderControl(field)}
                {error ? (
                  <p id={errorId(field.name)} className="field-error">
                    {error}
                  </p>
                ) : null}
              </div>
            )
          }
          return (
            <div key={field.name} className="field">
              <label
                id={`${fieldId(field.name)}-label`}
                htmlFor={fieldId(field.name)}
                className="field-label"
              >
                {field.label}
                {field.required ? (
                  <>
                    <span className="field-required" aria-hidden="true">
                      {' '}
                      *
                    </span>
                    <span className="sr-only"> (مطلوب)</span>
                  </>
                ) : null}
              </label>
              {renderControl(field)}
              {error ? (
                <p id={errorId(field.name)} className="field-error">
                  {error}
                </p>
              ) : null}
            </div>
          )
        })}
      </div>

      <div>
        <button type="submit" className="btn btn-primary" disabled={status === 'submitting'}>
          {status === 'submitting' ? 'جارٍ الإرسال…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
