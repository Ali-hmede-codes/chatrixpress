'use client'

import { useEffect, useRef, useState } from 'react'

import type { NetworkUnit } from '../lib/slots'

type AdsenseWindow = Window & { adsbygoogle?: unknown[] }

/** optAd360 does not report an empty box, so close it if nothing arrived. */
const EMPTY_AFTER_MS = 8_000

/**
 * A network ad box. It is created only once its place really shows the
 * network: AdSense fills every box it finds in the page, also hidden ones.
 */
export function AdNetworkUnit({
  unit,
  position,
  height,
}: {
  unit: NetworkUnit
  position: string
  height: { desktop: number; mobile: number }
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const requested = useRef(false)
  const [adHeight, setAdHeight] = useState<number | null>(null)
  const [empty, setEmpty] = useState(false)

  useEffect(() => {
    const slot = boxRef.current?.closest('ad-slot') as HTMLElement | null
    if (!slot) return
    const sync = () => {
      if (slot.dataset.show !== 'net') return
      const phone = window.matchMedia('(max-width: 767px)').matches
      setAdHeight((current) => current ?? (phone ? height.mobile : height.desktop))
    }
    sync()
    slot.addEventListener('ad-slot-change', sync)
    return () => slot.removeEventListener('ad-slot-change', sync)
  }, [height.desktop, height.mobile])

  useEffect(() => {
    if (adHeight === null) return
    if (unit.network === 'adsense') {
      if (requested.current) return
      requested.current = true
      try {
        const page = window as AdsenseWindow
        ;(page.adsbygoogle = page.adsbygoogle || []).push({})
      } catch {
        // A refused ad request must not break the page.
      }
      return
    }
    const timer = setTimeout(() => setEmpty(true), EMPTY_AFTER_MS)
    return () => clearTimeout(timer)
  }, [adHeight, unit.network])

  // Without a unit code optAd360 decides alone, so no room is kept free.
  const reserved = unit.network === 'adsense' || unit.html !== null
  return (
    <div
      ref={boxRef}
      className="ad-network"
      data-network={unit.network}
      data-reserved={reserved || undefined}
      data-empty={empty || undefined}
      style={
        {
          '--ad-height': `${height.desktop}px`,
          '--ad-height-mobile': `${height.mobile}px`,
        } as React.CSSProperties
      }
    >
      <span className="ad-label">إعلانات</span>
      {adHeight === null ? null : unit.network === 'adsense' ? (
        // Full width and a fixed height, both inline: Google's documented way
        // to size a unit yourself (support.google.com/adsense/answer/9183363).
        <ins
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', height: adHeight }}
          data-ad-client={unit.client}
          data-ad-slot={unit.slot}
        />
      ) : (
        <div
          id={`ad-${position.replaceAll('_', '-')}`}
          className="ad-network-box"
          // Rebuilt from checked attributes in lib/networks.ts, never raw input.
          dangerouslySetInnerHTML={{ __html: unit.html ?? '' }}
        />
      )}
    </div>
  )
}
