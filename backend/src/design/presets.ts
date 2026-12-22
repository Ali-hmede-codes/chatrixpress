/**
 * Curated design presets (docs/22-design-and-editorial-tools.md section 1).
 * Tokens are allowlisted; no arbitrary CSS, fonts, or colors from admin.
 */

export const PRESET_KEYS = ['classic', 'modern', 'bold'] as const
export const FONT_PAIRING_KEYS = ['sans', 'kufiHeadings'] as const
export const DENSITY_KEYS = ['comfortable', 'compact'] as const
export const HEADER_STYLE_KEYS = ['standard', 'centered'] as const
export const CARD_STYLE_KEYS = ['bordered', 'elevated', 'flat'] as const

export type PresetKey = (typeof PRESET_KEYS)[number]
export type FontPairingKey = (typeof FONT_PAIRING_KEYS)[number]
export type DensityKey = (typeof DENSITY_KEYS)[number]
export type HeaderStyleKey = (typeof HEADER_STYLE_KEYS)[number]
export type CardStyleKey = (typeof CARD_STYLE_KEYS)[number]

export type DesignSettings = {
  preset: PresetKey
  fontPairing: FontPairingKey
  density: DensityKey
  headerStyle: HeaderStyleKey
  cardStyle: CardStyleKey
  primaryColor?: string
  secondaryColor?: string
}

export const DESIGN_DEFAULTS: DesignSettings = {
  preset: 'classic',
  fontPairing: 'sans',
  density: 'comfortable',
  headerStyle: 'standard',
  cardStyle: 'flat',
}

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i

export function normalizeHexColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toUpperCase() : undefined
}

export function isAccessibleBrandColor(value: unknown, presetKey: unknown): boolean {
  const color = normalizeHexColor(value)
  if (!color) return false
  const { tokens } = getPreset(presetKey)
  return (
    contrastRatio(color, tokens.colorBg) >= 4.5 &&
    contrastRatio(color, tokens.colorSurface) >= 4.5
  )
}

export function validateBrandColor(value: unknown, presetKey: unknown): string | true {
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return true
  }
  if (!normalizeHexColor(value)) {
    return 'أدخل لونًا بصيغة #RRGGBB أو اتركه فارغًا لاستخدام لون النمط.'
  }
  if (!isAccessibleBrandColor(value, presetKey)) {
    return 'هذا اللون لا يحقق تباينًا كافيًا (4.5:1) مع خلفية الموقع. اختر لونًا أغمق أو غيّر النمط.'
  }
  return true
}

export type PresetTokens = {
  colorPrimary: string
  colorAccent: string
  colorBg: string
  colorSurface: string
  colorText: string
  colorMuted: string
  colorBorder: string
  radius: string
}

export type PresetDefinition = {
  key: PresetKey
  labelAr: string
  descriptionAr: string
  tokens: PresetTokens
}

export const PRESETS: Record<PresetKey, PresetDefinition> = {
  classic: {
    key: 'classic',
    labelAr: 'كلاسيكي',
    descriptionAr: 'صحيفة هادئة بعناوين مضغوطة',
    tokens: {
      colorPrimary: '#1F4E5F',
      colorAccent: '#B42318',
      colorBg: '#FAFAF8',
      colorSurface: '#FFFFFF',
      colorText: '#14181C',
      colorMuted: '#5B6470',
      colorBorder: '#E3E6EA',
      radius: '0.375rem',
    },
  },
  modern: {
    key: 'modern',
    labelAr: 'عصري',
    descriptionAr: 'تصميم نظيف ببطاقات مستديرة وروابط زرقاء',
    tokens: {
      colorPrimary: '#0E4FBF',
      colorAccent: '#B93815',
      colorBg: '#FFFFFF',
      colorSurface: '#F7F8FA',
      colorText: '#111827',
      colorMuted: '#4B5563',
      colorBorder: '#E5E7EB',
      radius: '0.75rem',
    },
  },
  bold: {
    key: 'bold',
    labelAr: 'جريء',
    descriptionAr: 'عناوين داكنة قوية وورق دافئ ولمسة حمراء',
    tokens: {
      colorPrimary: '#111827',
      colorAccent: '#D92D20',
      colorBg: '#FFFDF8',
      colorSurface: '#FFFFFF',
      colorText: '#111111',
      colorMuted: '#525252',
      colorBorder: '#E7E0D5',
      radius: '0.25rem',
    },
  },
}

export const DENSITY_TOKENS: Record<
  DensityKey,
  { sectionGap: string; cardPadding: string; bodyLineHeight: string }
> = {
  comfortable: {
    sectionGap: '3rem',
    cardPadding: '1.25rem',
    bodyLineHeight: '1.85',
  },
  compact: {
    sectionGap: '2rem',
    cardPadding: '0.9rem',
    bodyLineHeight: '1.65',
  },
}

export const CARD_STYLE_TOKENS: Record<
  CardStyleKey,
  { shadow: string; borderWidth: string }
> = {
  bordered: {
    shadow: 'none',
    borderWidth: '1px',
  },
  elevated: {
    shadow: '0 6px 20px rgb(15 23 42 / 0.08)',
    borderWidth: '0px',
  },
  flat: {
    shadow: 'none',
    borderWidth: '0px',
  },
}

export function isPresetKey(value: unknown): value is PresetKey {
  return typeof value === 'string' && (PRESET_KEYS as readonly string[]).includes(value)
}

export function normalizePresetKey(value: unknown): PresetKey {
  return isPresetKey(value) ? value : DESIGN_DEFAULTS.preset
}

export function getPreset(key: unknown): PresetDefinition {
  return PRESETS[normalizePresetKey(key)]
}

export function isDesignSetting<K extends keyof DesignSettings>(
  key: K,
  value: unknown,
): value is DesignSettings[K] {
  const lists: Record<keyof DesignSettings, readonly string[]> = {
    preset: PRESET_KEYS,
    fontPairing: FONT_PAIRING_KEYS,
    density: DENSITY_KEYS,
    headerStyle: HEADER_STYLE_KEYS,
    cardStyle: CARD_STYLE_KEYS,
    primaryColor: [],
    secondaryColor: [],
  }
  return typeof value === 'string' && lists[key].includes(value)
}

/** Coerce arbitrary stored design values back to allowlisted defaults. */
export function resolveDesignSettings(
  raw: Partial<Record<keyof DesignSettings, unknown>> | null | undefined,
): DesignSettings {
  const out: DesignSettings = { ...DESIGN_DEFAULTS }
  if (!raw) return out
  if (isDesignSetting('preset', raw.preset)) out.preset = raw.preset
  if (isDesignSetting('fontPairing', raw.fontPairing)) out.fontPairing = raw.fontPairing
  if (isDesignSetting('density', raw.density)) out.density = raw.density
  if (isDesignSetting('headerStyle', raw.headerStyle)) out.headerStyle = raw.headerStyle
  if (isDesignSetting('cardStyle', raw.cardStyle)) out.cardStyle = raw.cardStyle
  const primaryColor = normalizeHexColor(raw.primaryColor)
  if (primaryColor && isAccessibleBrandColor(primaryColor, out.preset)) {
    out.primaryColor = primaryColor
  }
  const secondaryColor = normalizeHexColor(raw.secondaryColor)
  if (secondaryColor && isAccessibleBrandColor(secondaryColor, out.preset)) {
    out.secondaryColor = secondaryColor
  }
  return out
}

/** Build CSS custom properties for the root HTML element (first paint). */
export function buildDesignCssVariables(
  settingsInput: Partial<DesignSettings> | null | undefined,
): Record<string, string> {
  const settings = resolveDesignSettings(settingsInput)
  const { tokens } = PRESETS[settings.preset]
  const density = DENSITY_TOKENS[settings.density]
  const card = CARD_STYLE_TOKENS[settings.cardStyle]

  return {
    '--color-primary': settings.primaryColor ?? tokens.colorPrimary,
    '--color-accent': settings.secondaryColor ?? tokens.colorAccent,
    '--color-bg': tokens.colorBg,
    '--color-surface': tokens.colorSurface,
    '--color-text': tokens.colorText,
    '--color-muted': tokens.colorMuted,
    '--color-border': tokens.colorBorder,
    '--radius': tokens.radius,
    '--section-gap': density.sectionGap,
    '--card-padding': density.cardPadding,
    '--body-line-height': density.bodyLineHeight,
    '--card-shadow': card.shadow,
    '--card-border-width': card.borderWidth,
  }
}

export function designDataAttributes(
  settingsInput: Partial<DesignSettings> | null | undefined,
): Record<string, string> {
  const settings = resolveDesignSettings(settingsInput)
  return {
    'data-preset': settings.preset,
    'data-density': settings.density,
    'data-font-pairing': settings.fontPairing,
    'data-header-style': settings.headerStyle,
    'data-card-style': settings.cardStyle,
  }
}

/** WCAG relative luminance for a #rrggbb color. */
export function relativeLuminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) throw new Error(`Invalid hex color: ${hex}`)
  const n = Number.parseInt(m[1], 16)
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

/** WCAG contrast ratio between two #rrggbb colors. */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground)
  const b = relativeLuminance(background)
  const hi = Math.max(a, b)
  const lo = Math.min(a, b)
  return (hi + 0.05) / (lo + 0.05)
}
