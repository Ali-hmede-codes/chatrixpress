'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * Thin line at the top of the screen from the click on a link until the next
 * page is there, so a slow connection never looks like a dead link. The
 * movement, the short wait before it shows and its end are in globals.css.
 */
export function NavProgress() {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const [loading, setLoading] = useState(false)

  useEffect(() => setLoading(false), [pathname, search])

  useEffect(() => {
    function onClick(event: MouseEvent) {
      // Next.js stops the browser's own navigation for the links it opens itself.
      if (!event.defaultPrevented || !(event.target instanceof Element)) return
      const link = event.target.closest<HTMLAnchorElement>('a[href]')
      if (!link || link.origin !== location.origin) return
      if (link.pathname === location.pathname && link.search === location.search) return
      setLoading(true)
    }
    window.addEventListener('click', onClick)
    return () => window.removeEventListener('click', onClick)
  }, [])

  return loading ? <div className="nav-progress" aria-hidden="true" /> : null
}
