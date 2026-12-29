'use client'

import { useEffect } from 'react'

import type { NetworkScripts } from '../lib/slots'

/**
 * Loads the chosen network once per visit, after React has started: network
 * scripts change the page, and doing that earlier breaks React's hydration.
 */
export function AdNetworkScripts({ network, scripts }: NetworkScripts) {
  const list = scripts.join(' ')

  useEffect(() => {
    for (const src of list.split(' ')) {
      if (document.querySelector(`script[src="${CSS.escape(src)}"]`)) continue
      const script = document.createElement('script')
      script.src = src
      // Keep the order: the consent script goes before the ads.
      script.async = false
      if (network === 'adsense') script.crossOrigin = 'anonymous'
      // Blocked or offline: close the empty boxes (globals.css).
      script.onerror = () => document.documentElement.setAttribute('data-ads-blocked', '')
      document.head.append(script)
    }
  }, [list, network])

  // optAd360 documents its script for sites where each page loads normally.
  // Let the browser follow links itself, so the script sees every page.
  useEffect(() => {
    if (network !== 'optad360') return
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(link instanceof HTMLAnchorElement) || link.origin !== location.origin) return
      const samePage = link.pathname === location.pathname && link.search === location.search
      if (!samePage) event.stopImmediatePropagation()
    }
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [network])

  return null
}
