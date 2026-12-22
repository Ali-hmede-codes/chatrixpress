import type { Payload } from 'payload'

import { getAdminSiteBrand } from './site-brand.server'

/** Simple site-name wordmark shown on the Payload login screen. */
export async function AdminLogo({ payload }: { payload?: Payload }) {
  const brand = await getAdminSiteBrand(payload)
  return (
    <span className="admin-logo">
      <span className="admin-logo__name" dir="auto">
        {brand.name}
      </span>
    </span>
  )
}

/** Compact mark used by Payload's admin breadcrumb/navigation slots. */
export function AdminIcon() {
  return (
    <svg
      className="graphic-icon admin-graphic-icon"
      viewBox="0 0 25 25"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="10" y="3.5" width="5" height="18" rx="2.5" fill="currentColor" />
    </svg>
  )
}
