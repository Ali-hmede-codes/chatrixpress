import { House } from 'lucide-react'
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

/** Home mark that starts the admin breadcrumb. */
export function AdminIcon() {
  return <House className="admin-graphic-icon" size={18} strokeWidth={1.9} aria-hidden="true" />
}
