import { describe, expect, it } from 'vitest'

import {
  CARD_STYLE_KEYS,
  DENSITY_KEYS,
  DESIGN_DEFAULTS,
  FONT_PAIRING_KEYS,
  HEADER_STYLE_KEYS,
  PRESETS,
  PRESET_KEYS,
  buildDesignCssVariables,
  contrastRatio,
  designDataAttributes,
  getPreset,
  isPresetKey,
  normalizePresetKey,
  relativeLuminance,
  resolveDesignSettings,
  validateBrandColor,
} from '../../src/design/presets'

describe('design presets registry', () => {
  it('has exactly three curated presets with Arabic labels', () => {
    expect([...PRESET_KEYS]).toEqual(['classic', 'modern', 'bold'])
    for (const key of PRESET_KEYS) {
      expect(PRESETS[key].key).toBe(key)
      expect(PRESETS[key].labelAr.length).toBeGreaterThan(0)
      expect(PRESETS[key].descriptionAr.length).toBeGreaterThan(0)
    }
    expect([...FONT_PAIRING_KEYS]).toEqual(['sans', 'kufiHeadings'])
    expect([...DENSITY_KEYS]).toEqual(['comfortable', 'compact'])
    expect([...HEADER_STYLE_KEYS]).toEqual(['standard', 'centered'])
    expect([...CARD_STYLE_KEYS]).toEqual(['bordered', 'elevated', 'flat'])
    expect(DESIGN_DEFAULTS.cardStyle).toBe('flat')
  })

  it('validates and normalizes preset keys', () => {
    expect(isPresetKey('modern')).toBe(true)
    expect(isPresetKey('custom')).toBe(false)
    expect(normalizePresetKey('bold')).toBe('bold')
    expect(normalizePresetKey('anything')).toBe('classic')
    expect(getPreset('unknown').key).toBe('classic')
  })

  it('coerces invalid stored settings to defaults', () => {
    expect(resolveDesignSettings(null)).toEqual(DESIGN_DEFAULTS)
    expect(
      resolveDesignSettings({
        preset: 'bold',
        fontPairing: 'kufiHeadings',
        density: 'compact',
        headerStyle: 'centered',
        cardStyle: 'elevated',
      }),
    ).toEqual({
      preset: 'bold',
      fontPairing: 'kufiHeadings',
      density: 'compact',
      headerStyle: 'centered',
      cardStyle: 'elevated',
    })
    expect(
      resolveDesignSettings({
        preset: 'hacked',
        fontPairing: 'url(evil)',
        density: 123,
        headerStyle: null,
        cardStyle: 'custom',
      }),
    ).toEqual(DESIGN_DEFAULTS)
  })

  it('builds allowlisted CSS variables only', () => {
    const vars = buildDesignCssVariables({
      preset: 'modern',
      density: 'compact',
      cardStyle: 'elevated',
    })
    expect(vars['--color-primary']).toBe('#0E4FBF')
    expect(vars['--radius']).toBe('0.75rem')
    expect(vars['--section-gap']).toBe('2rem')
    expect(vars['--card-border-width']).toBe('0px')
    for (const key of Object.keys(vars)) expect(key.startsWith('--')).toBe(true)
    // 7 palette tokens + radius + 3 density tokens + card shadow + card border width.
    expect(Object.keys(vars)).toHaveLength(13)
  })

  it('builds data attributes for the root element', () => {
    expect(designDataAttributes({ preset: 'bold', density: 'compact' })).toEqual({
      'data-preset': 'bold',
      'data-density': 'compact',
      'data-font-pairing': 'sans',
      'data-header-style': 'standard',
      'data-card-style': 'flat',
    })
  })

  it('applies accessible custom brand colors and falls back on inaccessible ones', () => {
    const vars = buildDesignCssVariables({
      preset: 'classic',
      primaryColor: '#123456',
      secondaryColor: '#7a1f1f',
    })
    expect(vars['--color-primary']).toBe('#123456')
    expect(vars['--color-accent']).toBe('#7A1F1F')
    expect(
      resolveDesignSettings({ preset: 'classic', primaryColor: '#123456' }).primaryColor,
    ).toBe('#123456')
    expect(
      resolveDesignSettings({ preset: 'classic', primaryColor: '#FFFF00' }).primaryColor,
    ).toBeUndefined()
    expect(resolveDesignSettings({ preset: 'classic', secondaryColor: '#123456' }).secondaryColor).toBe(
      '#123456',
    )
    expect(
      buildDesignCssVariables({ preset: 'classic', secondaryColor: '#FFFF00' })['--color-accent'],
    ).toBe(PRESETS.classic.tokens.colorAccent)
  })

  it('validates custom brand color syntax and contrast', () => {
    expect(validateBrandColor('', 'classic')).toBe(true)
    expect(validateBrandColor('#123456', 'classic')).toBe(true)
    expect(validateBrandColor('123456', 'classic')).toContain('#RRGGBB')
    expect(validateBrandColor('#FFFF00', 'classic')).toContain('4.5:1')
  })

  it('meets WCAG AA text contrast (4.5:1) in every preset', () => {
    for (const key of PRESET_KEYS) {
      const t = PRESETS[key].tokens
      expect(contrastRatio(t.colorText, t.colorBg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(t.colorText, t.colorSurface)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(t.colorMuted, t.colorBg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(t.colorMuted, t.colorSurface)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio('#FFFFFF', t.colorPrimary)).toBeGreaterThanOrEqual(4.5)
      // accent is used for links/badges on white as well
      expect(contrastRatio(t.colorAccent, t.colorSurface)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('computes luminance and contrast for black/white', () => {
    expect(relativeLuminance('#000000')).toBe(0)
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5)
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1)
    expect(() => relativeLuminance('red')).toThrow()
  })
})
