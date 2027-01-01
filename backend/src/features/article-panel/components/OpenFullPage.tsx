'use client'

import { useEffect } from 'react'

/** Loads the current address again as a normal page. */
export function OpenFullPage() {
  useEffect(() => window.location.reload(), [])
  return null
}
