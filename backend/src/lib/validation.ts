/**
 * Shared input validation helpers for globals, redirects and forms.
 */

function hasControlChars(value: string): boolean {
  return /[\u0000-\u001F\u007F]/.test(value)
}

/** Site-relative path (single leading slash, not protocol-relative) or https URL. */
export function isSafeNavUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const url = value.trim()
  if (!url || hasControlChars(url) || /\s/.test(url)) return false
  if (url.startsWith('//')) return false
  if (url.startsWith('/')) return true
  if (/^https:\/\//i.test(url)) {
    try {
      const parsed = new URL(url)
      return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password
    } catch {
      return false
    }
  }
  return false
}

/** Strict https URL without credentials. */
export function isStrictHttpsUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const url = value.trim()
  if (!url || hasControlChars(url) || /\s/.test(url)) return false
  if (!/^https:\/\//i.test(url)) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

/** Reasonable email format check (contactEmail, form fields). */
export function isEmailLike(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const email = value.trim()
  if (!email || email.length > 254 || /\s/.test(email)) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

/** Validate a redirects `from` path: starts with single `/`, no reserved prefixes. */
export const RESERVED_REDIRECT_PREFIXES = ['/admin', '/api', '/next', '/_next'] as const

export function isSafeRedirectFrom(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const from = value.trim()
  if (!from.startsWith('/') || from.startsWith('//')) return false
  if (hasControlChars(from) || /\s/.test(from)) return false
  if (from.includes('?') || from.includes('#')) return false
  const lower = from.toLowerCase()
  for (const prefix of RESERVED_REDIRECT_PREFIXES) {
    if (lower === prefix || lower.startsWith(`${prefix}/`)) return false
  }
  return from.length > 1
}

/** Redirects `to`: site-relative path starting with single `/`, or absolute https URL. */
export function isSafeRedirectTo(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const to = value.trim()
  if (!to || hasControlChars(to) || /\s/.test(to)) return false
  if (to.startsWith('//')) return false
  if (to.startsWith('/')) return true
  return isStrictHttpsUrl(to)
}
