/** Runs the real `<ad-slot>` script with a tiny stand-in for the browser. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AD_SLOT_SCRIPT } from '../../src/features/ads/lib/slot-element'

const NOW = Date.parse('2026-12-29T12:00:00.000Z')
const MINUTE = 60_000

type FakeSlot = { dataset: Record<string, string>; isConnected: boolean } & Record<string, any>

let AdSlotElement: new () => FakeSlot

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  const registry = new Map<string, unknown>()
  class HTMLElement extends EventTarget {
    dataset: Record<string, string> = {}
    isConnected = true
  }
  const customElements = {
    get: (name: string) => registry.get(name),
    define: (name: string, element: unknown) => registry.set(name, element),
  }
  const window = { customElements }
  new Function('window', 'customElements', 'HTMLElement', 'document', AD_SLOT_SCRIPT)(
    window,
    customElements,
    HTMLElement,
    new EventTarget(),
  )
  AdSlotElement = registry.get('ad-slot') as typeof AdSlotElement
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** A slot as cached HTML would contain it. */
function open(ads: Array<[number, number]>, options: { net?: boolean; show?: string; rendered?: number } = {}) {
  const slot = new AdSlotElement()
  Object.assign(slot.dataset, {
    ads: JSON.stringify(ads.map(([start, end]) => [NOW + start, NOW + end])),
    net: options.net ? '1' : '0',
    now: String(options.rendered ?? NOW),
    show: options.show ?? 'none',
  })
  slot.connectedCallback()
  return slot
}

describe('<ad-slot>', () => {
  it('corrects old HTML: an ended ad is hidden and a started one shown', () => {
    expect(open([[-60 * MINUTE, 0]], { show: '0' }).dataset.show).toBe('none')
    expect(open([[-60 * MINUTE, 0]], { show: '0', net: true }).dataset.show).toBe('net')
    expect(open([[0, MINUTE]], { show: 'net', net: true }).dataset.show).toBe('0')
    expect(open([[1, MINUTE]], { show: 'none' }).dataset.show).toBe('none')
  })

  it('shares a position between its running ads', () => {
    const ads: Array<[number, number]> = [[-1, MINUTE], [5, MINUTE], [-1, MINUTE]]
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect(open(ads).dataset.show).toBe('0')
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    expect(open(ads).dataset.show).toBe('2')
  })

  it('replaces an ad that ends while the page is open', () => {
    const slot = open([[-1, 10 * MINUTE]], { net: true })
    const changed = vi.fn()
    slot.addEventListener('ad-slot-change', changed)
    vi.advanceTimersByTime(10 * MINUTE - 1)
    expect(slot.dataset.show).toBe('0')
    vi.advanceTimersByTime(100)
    expect(slot.dataset.show).toBe('net')
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('does not swap in an ad that starts while the page is open', () => {
    const slot = open([[MINUTE, 10 * MINUTE]], { net: true })
    vi.advanceTimersByTime(5 * MINUTE)
    expect(slot.dataset.show).toBe('net')
  })

  it('handles end dates further away than one browser timer', () => {
    const days = 24 * 60 * MINUTE
    const slot = open([[-1, 30 * days]])
    vi.advanceTimersByTime(29 * days)
    expect(slot.dataset.show).toBe('0')
    vi.advanceTimersByTime(2 * days)
    expect(slot.dataset.show).toBe('none')
  })

  it('trusts the page over a device clock that is behind', () => {
    const rendered = NOW + 60 * MINUTE
    expect(open([[59 * MINUTE, 90 * MINUTE]], { rendered }).dataset.show).toBe('0')
    expect(open([[-MINUTE, 59 * MINUTE]], { rendered }).dataset.show).toBe('none')
  })

  it('stops its timer when it leaves the page, and survives bad data', () => {
    const slot = open([[-1, MINUTE]])
    slot.disconnectedCallback()
    expect(vi.getTimerCount()).toBe(0)
    slot.dataset.ads = '{'
    slot.connectedCallback()
    expect(slot.dataset.show).toBe('none')
  })
})
