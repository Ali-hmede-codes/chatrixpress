import { describe, expect, it } from 'vitest'

import {
  headerLogoAspectRatio,
  headerShowsSiteName,
  normalizeHeaderLogoAspect,
} from '../../src/lib/header-logo'

describe('header logo display', () => {
  it('normalizes supported aspect-ratio choices and defaults legacy data to original', () => {
    expect(normalizeHeaderLogoAspect('1:1')).toBe('1:1')
    expect(normalizeHeaderLogoAspect('4:3')).toBe('4:3')
    expect(normalizeHeaderLogoAspect('16:9')).toBe('16:9')
    expect(normalizeHeaderLogoAspect('original')).toBe('original')
    expect(normalizeHeaderLogoAspect('3:2')).toBe('original')
    expect(normalizeHeaderLogoAspect(undefined)).toBe('original')
  })

  it('returns preset and intrinsic CSS aspect ratios', () => {
    expect(headerLogoAspectRatio('1:1', { width: 1200, height: 600 })).toBe('1 / 1')
    expect(headerLogoAspectRatio('4:3', null)).toBe('4 / 3')
    expect(headerLogoAspectRatio('16:9', null)).toBe('16 / 9')
    expect(headerLogoAspectRatio('original', { width: 1200, height: 630 })).toBe('1200 / 630')
    expect(headerLogoAspectRatio(undefined, { width: '400', height: '300' })).toBe('400 / 300')
  })

  it('falls back safely when the original media dimensions are missing', () => {
    expect(headerLogoAspectRatio('original', null)).toBe('1 / 1')
    expect(headerLogoAspectRatio('original', { width: 0, height: 500 })).toBe('1 / 1')
    expect(headerLogoAspectRatio('original', { width: 'wide', height: 500 })).toBe('1 / 1')
  })

  it('shows the site name by default, but allows hiding it only when a logo exists', () => {
    expect(headerShowsSiteName(undefined, false)).toBe(true)
    expect(headerShowsSiteName(undefined, true)).toBe(true)
    expect(headerShowsSiteName(true, true)).toBe(true)
    expect(headerShowsSiteName(false, true)).toBe(false)
    expect(headerShowsSiteName(false, false)).toBe(true)
  })
})
