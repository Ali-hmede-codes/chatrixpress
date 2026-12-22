import { APIError } from 'payload'
import type { Access, CollectionBeforeValidateHook } from 'payload'

import { getFeatureFlags } from '../../lib/flags.server'
import { parseFormDefinition, validateFormSubmission } from './lib/validation'

type AnyRecord = Record<string, unknown>

function relationId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const record = value as AnyRecord
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
  }
  return null
}

/**
 * Public create for `form-submissions` is gated by the `contactForm` feature
 * flag server-side, so disabling the flag rejects writes even through the
 * REST endpoint (docs/19 section 4). Admin/service writes still use their own
 * authenticated Local API calls.
 */
export const contactFormSubmissionCreate: Access = async ({ req }) => {
  // Authenticated admins may still create via Local API if ever needed.
  if (req.user) {
    const role = (req.user as { role?: unknown }).role
    if (role === 'admin') return true
  }
  const flags = await getFeatureFlags()
  return flags.contactForm === true
}

/**
 * Server-side validation of anonymous form submissions against the referenced
 * form definition (required fields, email/number/date syntax, select options,
 * consent checkbox, unknown fields, length limits). Runs on create for every
 * entry path, including the public REST endpoint.
 */
export const validateContactFormSubmission: CollectionBeforeValidateHook = async ({
  data,
  operation,
  req,
}) => {
  if (!data || operation !== 'create') return data
  const out = data as AnyRecord
  const formId = relationId(out.form)
  if (formId === null) {
    throw new APIError('النموذج المطلوب غير محدد.', 400, { errors: [{ message: 'النموذج المطلوب غير محدد.' }] }, true)
  }

  let formDoc: unknown
  try {
    formDoc = await req.payload.findByID({
      collection: 'forms',
      id: formId,
      depth: 0,
      overrideAccess: true,
      disableErrors: true,
    })
  } catch {
    formDoc = null
  }
  if (!formDoc) {
    throw new APIError(
      'النموذج المطلوب غير موجود.',
      400,
      { errors: [{ message: 'النموذج المطلوب غير موجود.' }] },
      true,
    )
  }

  const definition = parseFormDefinition(formDoc)
  const result = validateFormSubmission(definition, out.submissionData)
  if (!result.ok) {
    throw new APIError(
      result.errors.join(' '),
      400,
      { errors: result.errors.map((message) => ({ message })) },
      true,
    )
  }
  out.submissionData = result.data
  return out
}
