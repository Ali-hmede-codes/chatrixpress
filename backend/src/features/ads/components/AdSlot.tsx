import { getImageProps } from 'next/image'
import type { DetailedHTMLProps, HTMLAttributes } from 'react'

import { AD_POSITIONS, type AdPositionKey } from '../lib/positions'
import { initialShow, type AdSlots, type CustomAd } from '../lib/slots'
import { AdNetworkUnit } from './AdNetworkUnit'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ad-slot': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>
    }
  }
}

function AdPicture({ ad, sizes }: { ad: CustomAd; sizes: string }) {
  const main = getImageProps({
    src: ad.image.url,
    width: ad.image.width,
    height: ad.image.height,
    alt: ad.name,
    sizes,
    loading: 'lazy',
  }).props
  const mobile = ad.mobileImage
    ? getImageProps({
        src: ad.mobileImage.url,
        width: ad.mobileImage.width,
        height: ad.mobileImage.height,
        alt: '',
        sizes: '100vw',
      }).props
    : null
  return (
    <picture>
      {mobile ? (
        <source
          media="(max-width: 767px)"
          srcSet={mobile.srcSet}
          sizes={mobile.sizes}
          width={mobile.width}
          height={mobile.height}
        />
      ) : null}
      <img {...main} />
    </picture>
  )
}

/**
 * One place on a page. Every ad that may run while this HTML is cached is
 * present; `<ad-slot>` shows the right one (lib/slot-element.ts). Renders
 * nothing at all when the place has no ad and no network.
 */
export function AdSlot({ slots, position }: { slots: AdSlots; position: AdPositionKey }) {
  const slot = slots[position]
  if (!slot) return null
  const { height, imageSizes } = AD_POSITIONS[position]
  const now = Date.now()
  return (
    <ad-slot
      data-position={position}
      data-now={now}
      data-ads={JSON.stringify(slot.ads.map((ad) => [ad.startAt, ad.endAt]))}
      data-net={slot.unit ? '1' : '0'}
      data-show={initialShow(slot, now)}
      // The element may choose another ad before React starts.
      suppressHydrationWarning
    >
      {slot.ads.map((ad) => {
        const external = !ad.url.startsWith('/')
        return (
          <div className="ad-item" key={ad.id}>
            <span className="ad-label">إعلان</span>
            <a href={ad.url} rel="sponsored noopener" {...(external ? { target: '_blank' } : {})}>
              <AdPicture ad={ad} sizes={imageSizes} />
            </a>
          </div>
        )
      })}
      {slot.unit ? <AdNetworkUnit unit={slot.unit} position={position} height={height} /> : null}
    </ad-slot>
  )
}
