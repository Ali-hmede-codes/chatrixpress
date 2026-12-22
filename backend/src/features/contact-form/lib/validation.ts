/**
 * Pure server-side validation for contact form submissions (docs/04 section 10.3,
 * docs/06 section 4.8, docs/11 section 4.6). The Form Builder plugin stores
 * `submissionData` as an array of { field, value } rows; this module validates
 * those rows against the referenced form definition: required fields, types,
 * allowed options, consent checkboxes, and generous length limits. No uploads
 * and no payment fields exist in v1.
 */

import { isEmailLike } from '../../../lib/validation'

export const MAX_SUBMISSION_ENTRIES = 50
export const MAX_FIELD_NAME_LENGTH = 100
export const MAX_TEXT_LENGTH = 300
export const MAX_TEXTAREA_LENGTH = 5000
export const MAX_EMAIL_LENGTH = 254
export const MAX_NUMBER_LENGTH = 40
export const MAX_DATE_LENGTH = 40
export const MAX_OPTION_LENGTH = 200

export const SUPPORTED_FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'select',
  'radio',
  'checkbox',
  'number',
  'date',
  'country',
  'state',
] as const

export type SupportedFieldType = (typeof SUPPORTED_FIELD_TYPES)[number]

export type FormFieldDef = {
  blockType: SupportedFieldType
  name: string
  label: string
  required: boolean
  options: Array<{ label: string; value: string }>
}

export type ParsedFormDefinition = {
  id: string | number | null
  title: string
  fields: FormFieldDef[]
}

export type SubmissionEntry = {
  field: string
  value: string
}

export type SubmissionValidationResult =
  | { ok: true; data: SubmissionEntry[] }
  | { ok: false; errors: string[] }

type AnyRecord = Record<string, unknown>

function isPlainObject(value: unknown): value is AnyRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Maximum length allowed for a field type. */
export function maxLengthForField(type: SupportedFieldType): number {
  switch (type) {
    case 'text':
      return MAX_TEXT_LENGTH
    case 'textarea':
      return MAX_TEXTAREA_LENGTH
    case 'email':
      return MAX_EMAIL_LENGTH
    case 'number':
      return MAX_NUMBER_LENGTH
    case 'date':
      return MAX_DATE_LENGTH
    case 'checkbox':
      return 8
    case 'select':
    case 'radio':
    case 'country':
    case 'state':
      return MAX_OPTION_LENGTH
    default:
      return MAX_TEXT_LENGTH
  }
}

function optionValue(option: unknown): string | null {
  if (!isPlainObject(option)) return null
  const value = option.value
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return null
}

/**
 * Normalize a stored `forms` document into the minimal definition needed for
 * validation. Returns null when the form definition is unusable (e.g. it
 * contains upload/payment fields that are disabled in v1).
 */
export function parseFormDefinition(form: unknown): ParsedFormDefinition | null {
  if (!isPlainObject(form)) return null
  if (!Array.isArray(form.fields)) return null
  const fields: FormFieldDef[] = []
  const seen = new Set<string>()

  for (const block of form.fields) {
    if (!isPlainObject(block)) continue
    const blockType = block.blockType
    // A presentational message block is not an input.
    if (blockType === 'message') continue
    if (blockType === 'upload' || blockType === 'payment') return null
    if (typeof blockType !== 'string') return null
    if (!(SUPPORTED_FIELD_TYPES as readonly string[]).includes(blockType)) {
      return null
    }
    if (typeof block.name !== 'string') return null
    const name = block.name.trim()
    if (!name || name.length > MAX_FIELD_NAME_LENGTH) return null
    if (seen.has(name)) return null
    seen.add(name)

    const options: Array<{ label: string; value: string }> = []
    if (Array.isArray(block.options)) {
      for (const option of block.options) {
        const value = optionValue(option)
        if (value === null) continue
        const label =
          isPlainObject(option) && typeof option.label === 'string' ? option.label : value
        options.push({ label, value })
      }
    }

    fields.push({
      blockType: blockType as SupportedFieldType,
      name,
      label:
        typeof block.label === 'string' && block.label.trim()
          ? block.label.trim()
          : name,
      required: block.required === true,
      options,
    })
  }

  const id =
    typeof form.id === 'string' || typeof form.id === 'number' ? form.id : null
  return {
    id,
    title: typeof form.title === 'string' ? form.title : '',
    fields,
  }
}

function coerceRawValue(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (value === null || value === undefined) return ''
  return null
}

const TRUTHY = new Set(['true', 'on', '1', 'yes', 'نعم'])
const FALSY = new Set(['false', 'off', '0', 'no', '', 'لا'])

function normalizeCheckbox(value: string): 'true' | 'false' | null {
  const lowered = value.trim().toLowerCase()
  if (TRUTHY.has(lowered)) return 'true'
  if (FALSY.has(lowered)) return 'false'
  return null
}

function isPlainNumber(value: string): boolean {
  return /^-?\d+(?:\.\d+)?$/.test(value.trim())
}

function isIsoDateLike(value: string): boolean {
  const trimmed = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(trimmed)) {
    return false
  }
  const parsed = new Date(trimmed)
  return !Number.isNaN(parsed.getTime())
}

function hasControlChars(value: string): boolean {
  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)
}

/**
 * Validate and normalize a raw `submissionData` payload against the form
 * definition. Pure function: no database, no network. Errors are Arabic
 * messages safe to show to the reader.
 */
export function validateFormSubmission(
  form: ParsedFormDefinition | null,
  rawSubmissionData: unknown,
): SubmissionValidationResult {
  if (!form) {
    return { ok: false, errors: ['النموذج المطلوب غير متاح.'] }
  }
  if (!Array.isArray(rawSubmissionData) || rawSubmissionData.length === 0) {
    return { ok: false, errors: ['يرجى تعبئة حقول النموذج المطلوبة.'] }
  }
  if (rawSubmissionData.length > MAX_SUBMISSION_ENTRIES) {
    return { ok: false, errors: ['عدد الحقول المرسلة أكبر من المسموح.'] }
  }

  const byName = new Map(form.fields.map((field) => [field.name, field]))
  const submitted = new Map<string, string>()
  const errors: string[] = []

  for (const entry of rawSubmissionData) {
    if (!isPlainObject(entry)) {
      return { ok: false, errors: ['بيانات النموذج المرسلة غير صالحة.'] }
    }
    if (typeof entry.field !== 'string') {
      return { ok: false, errors: ['بيانات النموذج المرسلة غير صالحة.'] }
    }
    const name = entry.field.trim()
    if (!name || name.length > MAX_FIELD_NAME_LENGTH) {
      return { ok: false, errors: ['بيانات النموذج المرسلة غير صالحة.'] }
    }
    if (!byName.has(name)) {
      errors.push('بيانات النموذج تحتوي على حقل غير معروف.')
      continue
    }
    const value = coerceRawValue(entry.value)
    if (value === null) {
      errors.push('بيانات النموذج المرسلة غير صالحة.')
      continue
    }
    const def = byName.get(name) as FormFieldDef
    if (value.length > maxLengthForField(def.blockType)) {
      errors.push(`الحقل «${def.label}» أطول من المسموح.`)
      continue
    }
    if (hasControlChars(value)) {
      errors.push(`الحقل «${def.label}» يحتوي على رموز غير مسموحة.`)
      continue
    }
    if (submitted.has(name)) {
      errors.push(`تم إرسال الحقل «${def.label}» أكثر من مرة.`)
      continue
    }
    submitted.set(name, value)
  }

  if (errors.length > 0) return { ok: false, errors }

  const normalized: SubmissionEntry[] = []

  for (const def of form.fields) {
    const raw = submitted.get(def.name)
    const value = raw === undefined ? '' : raw
    const trimmed = value.trim()

    if (def.blockType === 'checkbox') {
      const flag = normalizeCheckbox(value)
      if (flag === null) {
        errors.push(`قيمة الحقل «${def.label}» غير صالحة.`)
        continue
      }
      if (def.required && flag !== 'true') {
        errors.push(`يجب تحديد الموافقة على «${def.label}».`)
        continue
      }
      if (raw !== undefined) normalized.push({ field: def.name, value: flag })
      continue
    }

    if (!trimmed) {
      if (def.required) {
        errors.push(`الحقل «${def.label}» مطلوب.`)
      }
      continue
    }

    switch (def.blockType) {
      case 'email': {
        if (!isEmailLike(trimmed)) {
          errors.push(`أدخل بريدًا إلكترونيًا صالحًا في الحقل «${def.label}».`)
          continue
        }
        normalized.push({ field: def.name, value: trimmed })
        break
      }
      case 'number': {
        if (!isPlainNumber(trimmed)) {
          errors.push(`الحقل «${def.label}» يجب أن يكون رقمًا صالحًا.`)
          continue
        }
        normalized.push({ field: def.name, value: trimmed })
        break
      }
      case 'date': {
        if (!isIsoDateLike(trimmed)) {
          errors.push(`الحقل «${def.label}» يجب أن يحتوي تاريخًا صالحًا.`)
          continue
        }
        normalized.push({ field: def.name, value: trimmed })
        break
      }
      case 'select':
      case 'radio': {
        const allowed = def.options.map((option) => option.value)
        if (!allowed.includes(trimmed)) {
          errors.push(`اختر قيمة صالحة للحقل «${def.label}».`)
          continue
        }
        normalized.push({ field: def.name, value: trimmed })
        break
      }
      default: {
        normalized.push({ field: def.name, value: trimmed })
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, data: normalized }
}
