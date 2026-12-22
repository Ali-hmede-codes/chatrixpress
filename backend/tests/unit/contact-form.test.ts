import { describe, expect, it } from 'vitest'

import {
  MAX_SUBMISSION_ENTRIES,
  MAX_TEXTAREA_LENGTH,
  parseFormDefinition,
  validateFormSubmission,
  type ParsedFormDefinition,
} from '../../src/features/contact-form/lib/validation'

const CONTACT_FORM_RAW = {
  id: 5,
  title: 'اتصل بنا',
  fields: [
    {
      blockType: 'message',
      message: { root: { type: 'root', children: [] } },
    },
    { blockType: 'text', name: 'name', label: 'الاسم', required: true },
    { blockType: 'email', name: 'email', label: 'البريد الإلكتروني', required: true },
    {
      blockType: 'select',
      name: 'subject',
      label: 'الموضوع',
      required: true,
      options: [
        { label: 'استفسار', value: 'استفسار' },
        { label: 'شكوى', value: 'شكوى' },
      ],
    },
    { blockType: 'textarea', name: 'message', label: 'الرسالة', required: true },
    {
      blockType: 'checkbox',
      name: 'consent',
      label: 'أوافق على إرسال رسالتي',
      required: true,
    },
  ],
}

function contactForm(): ParsedFormDefinition {
  const parsed = parseFormDefinition(CONTACT_FORM_RAW)
  if (!parsed) throw new Error('fixture form must parse')
  return parsed
}

function validEntries() {
  return [
    { field: 'name', value: '  أحمد علي  ' },
    { field: 'email', value: ' ahmed@example.com ' },
    { field: 'subject', value: 'استفسار' },
    { field: 'message', value: 'مرحبًا، لدي استفسار عن الخبر.' },
    { field: 'consent', value: 'true' },
  ]
}

describe('parseFormDefinition', () => {
  it('parses the contact form fixture and skips message blocks', () => {
    const parsed = parseFormDefinition(CONTACT_FORM_RAW)
    expect(parsed).not.toBeNull()
    expect(parsed?.id).toBe(5)
    expect(parsed?.fields.map((f) => f.name)).toEqual([
      'name',
      'email',
      'subject',
      'message',
      'consent',
    ])
    expect(parsed?.fields[2].options).toEqual([
      { label: 'استفسار', value: 'استفسار' },
      { label: 'شكوى', value: 'شكوى' },
    ])
  })

  it('rejects disabled upload/payment fields and malformed definitions', () => {
    expect(parseFormDefinition(null)).toBeNull()
    expect(parseFormDefinition({ fields: 'nope' })).toBeNull()
    expect(
      parseFormDefinition({
        fields: [{ blockType: 'upload', name: 'file', uploadCollection: 'media' }],
      }),
    ).toBeNull()
    expect(
      parseFormDefinition({ fields: [{ blockType: 'payment', name: 'pay' }] }),
    ).toBeNull()
    expect(
      parseFormDefinition({
        fields: [
          { blockType: 'text', name: 'name' },
          { blockType: 'email', name: 'name' },
        ],
      }),
    ).toBeNull()
    expect(parseFormDefinition({ fields: [{ blockType: 'text', name: '' }] })).toBeNull()
    expect(parseFormDefinition({ fields: [{ blockType: 'unknown', name: 'x' }] })).toBeNull()
  })

  it('falls back to field name as label and marks non-required fields optional', () => {
    const parsed = parseFormDefinition({
      fields: [{ blockType: 'text', name: 'company' }],
    })
    expect(parsed?.fields).toEqual([
      { blockType: 'text', name: 'company', label: 'company', required: false, options: [] },
    ])
  })
})

describe('validateFormSubmission', () => {
  it('accepts a valid contact submission and normalizes values in field order', () => {
    const result = validateFormSubmission(contactForm(), validEntries())
    expect(result).toEqual({
      ok: true,
      data: [
        { field: 'name', value: 'أحمد علي' },
        { field: 'email', value: 'ahmed@example.com' },
        { field: 'subject', value: 'استفسار' },
        { field: 'message', value: 'مرحبًا، لدي استفسار عن الخبر.' },
        { field: 'consent', value: 'true' },
      ],
    })
  })

  it('accepts entries in any order and normalizes Arabic consent values', () => {
    const entries = validEntries().reverse()
    const consent = entries.find((e) => e.field === 'consent')
    if (consent) consent.value = 'نعم'
    const result = validateFormSubmission(contactForm(), entries)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.map((e) => e.field)).toEqual([
        'name',
        'email',
        'subject',
        'message',
        'consent',
      ])
      expect(result.data[4].value).toBe('true')
    }
  })

  it('reports missing required fields with Arabic labels', () => {
    const result = validateFormSubmission(contactForm(), [
      { field: 'email', value: 'ahmed@example.com' },
      { field: 'subject', value: 'استفسار' },
      { field: 'consent', value: 'true' },
    ])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors).toContain('الحقل «الاسم» مطلوب.')
      expect(result.errors).toContain('الحقل «الرسالة» مطلوب.')
    }
  })

  it('rejects invalid email, select option, and unchecked required consent', () => {
    const result = validateFormSubmission(contactForm(), [
      { field: 'name', value: 'أحمد' },
      { field: 'email', value: 'not-an-email' },
      { field: 'subject', value: 'قيمة غير مسموحة' },
      { field: 'message', value: 'نص' },
      { field: 'consent', value: 'false' },
    ])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes('بريدًا إلكترونيًا صالحًا'))).toBe(true)
      expect(result.errors.some((e) => e.includes('اختر قيمة صالحة'))).toBe(true)
      expect(result.errors.some((e) => e.includes('يجب تحديد الموافقة'))).toBe(true)
    }
  })

  it('rejects unknown fields, duplicate fields, and non-string values', () => {
    const unknown = validateFormSubmission(contactForm(), [
      ...validEntries(),
      { field: 'admin', value: 'x' },
    ])
    expect(unknown.ok).toBe(false)
    if (!unknown.ok) expect(unknown.errors[0]).toContain('حقل غير معروف')

    const duplicate = validateFormSubmission(contactForm(), [
      ...validEntries(),
      { field: 'name', value: 'مرة ثانية' },
    ])
    expect(duplicate.ok).toBe(false)
    if (!duplicate.ok) expect(duplicate.errors.some((e) => e.includes('أكثر من مرة'))).toBe(true)

    const badValue = validateFormSubmission(contactForm(), [
      ...validEntries(),
      { field: 'name', value: { nested: true } },
    ])
    expect(badValue.ok).toBe(false)
  })

  it('rejects empty, non-array, and oversized submission payloads', () => {
    expect(validateFormSubmission(contactForm(), []).ok).toBe(false)
    expect(validateFormSubmission(contactForm(), 'nope').ok).toBe(false)
    expect(validateFormSubmission(contactForm(), [null]).ok).toBe(false)
    const many = Array.from({ length: MAX_SUBMISSION_ENTRIES + 1 }, () => ({
      field: 'name',
      value: 'x',
    }))
    const result = validateFormSubmission(contactForm(), many)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[0]).toContain('أكبر من المسموح')
  })

  it('rejects overlong values and control characters', () => {
    const longEntries = validEntries().map((e) =>
      e.field === 'message' ? { ...e, value: 'ا'.repeat(MAX_TEXTAREA_LENGTH + 1) } : e,
    )
    const overlong = validateFormSubmission(contactForm(), longEntries)
    expect(overlong.ok).toBe(false)
    if (!overlong.ok) expect(overlong.errors.some((e) => e.includes('أطول من المسموح'))).toBe(true)

    const control = validateFormSubmission(
      contactForm(),
      validEntries().map((e) => (e.field === 'name' ? { ...e, value: 'أحمد\u0000' } : e)),
    )
    expect(control.ok).toBe(false)
    if (!control.ok) expect(control.errors.some((e) => e.includes('رموز غير مسموحة'))).toBe(true)
  })

  it('rejects a null form definition', () => {
    const result = validateFormSubmission(null, validEntries())
    expect(result.ok).toBe(false)
  })

  it('supports optional fields, numbers, dates, radios, and optional checkboxes', () => {
    const form = parseFormDefinition({
      fields: [
        { blockType: 'text', name: 'company', label: 'الشركة', required: false },
        { blockType: 'number', name: 'age', label: 'العمر', required: false },
        { blockType: 'date', name: 'when', label: 'التاريخ', required: false },
        {
          blockType: 'radio',
          name: 'channel',
          label: 'القناة',
          required: false,
          options: [{ label: 'هاتف', value: 'phone' }],
        },
        { blockType: 'checkbox', name: 'updates', label: 'تحديثات', required: false },
      ],
    })
    expect(form).not.toBeNull()
    // All optional and empty: valid, no entries stored.
    expect(validateFormSubmission(form, [{ field: 'company', value: '  ' }])).toEqual({
      ok: true,
      data: [],
    })
    const valid = validateFormSubmission(form, [
      { field: 'age', value: '35' },
      { field: 'when', value: '2026-12-18' },
      { field: 'channel', value: 'phone' },
      { field: 'updates', value: '0' },
    ])
    expect(valid.ok).toBe(true)
    if (valid.ok) {
      expect(valid.data).toEqual([
        { field: 'age', value: '35' },
        { field: 'when', value: '2026-12-18' },
        { field: 'channel', value: 'phone' },
        { field: 'updates', value: 'false' },
      ])
    }
    const invalid = validateFormSubmission(form, [
      { field: 'age', value: 'abc' },
      { field: 'when', value: '18/12/2026' },
      { field: 'channel', value: 'fax' },
      { field: 'updates', value: 'maybe' },
    ])
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.errors.length).toBe(4)
  })
})
