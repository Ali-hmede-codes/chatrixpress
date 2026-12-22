import { NextResponse, type NextRequest } from 'next/server'

import {
  parseFormDefinition,
  validateFormSubmission,
} from '@/features/contact-form/lib/validation'
import { getFeatureFlags } from '@/lib/flags.server'
import { lexicalToPlainText } from '@/lib/lexical'
import { findPublicFormById, getPublicPayload } from '@/lib/public'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
}

const RATE_WINDOW_MS = 10 * 60 * 1000
const RATE_MAX_REQUESTS = 5
const RATE_MAX_BUCKETS = 5000
const DEFAULT_SUCCESS_MESSAGE =
  'شكرًا لتواصلك معنا. تم استلام رسالتك وسيعود إليك فريقنا في أقرب وقت ممكن.'

type RateBucket = { count: number; resetAt: number }

const globalStore = globalThis as unknown as {
  __chatrixContactRateBuckets?: Map<string, RateBucket>
}
const buckets: Map<string, RateBucket> =
  globalStore.__chatrixContactRateBuckets ?? new Map<string, RateBucket>()
globalStore.__chatrixContactRateBuckets = buckets

function clientKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'unknown'
}

/** Sliding fixed-window in-memory limiter; returns 429 metadata when exceeded. */
function consumeRateLimit(key: string, now: number): { allowed: boolean; retryAfter: number } {
  if (buckets.size > RATE_MAX_BUCKETS) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey)
    }
  }
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return { allowed: true, retryAfter: 0 }
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }
  existing.count += 1
  return { allowed: true, retryAfter: 0 }
}

function jsonError(
  status: number,
  errors: string[],
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return NextResponse.json(
    { ok: false, errors, ...extra },
    { status, headers: { ...NO_STORE_HEADERS, ...headers } },
  )
}

/**
 * Public contact form submission endpoint (docs/06 4.8, docs/11 4.6).
 * Feature-flag gated, rate limited, validated against the stored form
 * definition, then created through the Local API with overrideAccess: false
 * so the collection's create access + validation hooks also run.
 */
export async function POST(request: NextRequest) {
  const flags = await getFeatureFlags()
  if (!flags.contactForm) {
    return jsonError(403, ['النموذج غير متاح حالياً.'])
  }

  const now = Date.now()
  const rate = consumeRateLimit(clientKey(request), now)
  if (!rate.allowed) {
    return jsonError(
      429,
      ['تم استلام طلبات كثيرة. حاول بعد قليل.'],
      { rateLimited: true },
      { 'Retry-After': String(rate.retryAfter) },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError(400, ['بيانات الطلب غير صالحة.'])
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonError(400, ['بيانات الطلب غير صالحة.'])
  }
  const record = body as Record<string, unknown>
  const formId = record.formId
  if (
    !(typeof formId === 'string' && formId.trim()) &&
    !(typeof formId === 'number' && Number.isFinite(formId))
  ) {
    return jsonError(400, ['النموذج المطلوب غير محدد.'])
  }

  const formDoc = await findPublicFormById(formId)
  if (!formDoc) {
    return jsonError(400, ['النموذج المطلوب غير موجود.'])
  }

  const definition = parseFormDefinition(formDoc)
  if (!definition) {
    return jsonError(400, ['النموذج المطلوب غير متاح.'])
  }

  const validation = validateFormSubmission(definition, record.submissionData)
  if (!validation.ok) {
    return jsonError(400, validation.errors)
  }

  try {
    const payload = await getPublicPayload()
    await payload.create({
      collection: 'form-submissions',
      data: {
        form: formDoc.id ?? formId,
        submissionData: validation.data,
      } as never,
      overrideAccess: false,
      user: null,
    })
  } catch (error) {
    const status =
      typeof (error as { status?: unknown })?.status === 'number'
        ? ((error as { status: number }).status as number)
        : null
    const data = (error as { data?: { errors?: unknown } })?.data
    const messages =
      data && Array.isArray(data.errors)
        ? data.errors
            .map((entry) =>
              entry && typeof entry === 'object' && typeof (entry as { message?: unknown }).message === 'string'
                ? ((entry as { message: string }).message as string)
                : null,
            )
            .filter((message): message is string => Boolean(message))
        : []

    if (status === 429) {
      return jsonError(429, ['تم استلام طلبات كثيرة. حاول بعد قليل.'], { rateLimited: true })
    }
    if (status === 400 || status === 403) {
      return jsonError(status, messages.length > 0 ? messages : ['بيانات النموذج المرسلة غير صالحة.'])
    }
    console.error('[contact] form submission failed.', error)
    return jsonError(500, ['تعذّر إرسال النموذج حالياً. حاول مرة أخرى بعد قليل.'])
  }

  let successMessage = ''
  try {
    successMessage = lexicalToPlainText(formDoc.confirmationMessage).trim()
  } catch {
    successMessage = ''
  }

  return NextResponse.json(
    { ok: true, message: successMessage || DEFAULT_SUCCESS_MESSAGE },
    { headers: NO_STORE_HEADERS },
  )
}
