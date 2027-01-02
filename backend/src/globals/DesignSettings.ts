import type { Field, GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { pictureChoices } from '../components/admin/field-components'
import { purgeEverything } from '../lib/cloudflare'
import {
  CARD_STYLE_KEYS,
  DENSITY_KEYS,
  DESIGN_DEFAULTS,
  FONT_PAIRING_KEYS,
  HEADER_STYLE_KEYS,
  PRESET_KEYS,
  validateBrandColor,
} from '../design/presets'

export const purgeDesignAfterChange: GlobalAfterChangeHook = async ({ doc }) => {
  try {
    const result = await purgeEverything()
    if (!result.ok) console.error('[design] purgeEverything failed after design-settings save.')
  } catch (error) {
    console.error('[design] purgeEverything failed after design-settings save.', error)
  }
  return doc
}

const COLOR_FIELDS = new Set(['preset', 'primaryColor', 'secondaryColor'])

/** Unnamed tabs, so every field keeps its path. */
function inTabs(fields: Field[]): Field[] {
  const isColor = (field: Field) => 'name' in field && COLOR_FIELDS.has(String(field.name))
  return [
    {
      type: 'tabs',
      tabs: [
        { label: 'الألوان', fields: fields.filter(isColor) },
        { label: 'الخط والشكل', fields: fields.filter((field) => !isColor(field)) },
      ],
    },
  ]
}

export const DesignSettings: GlobalConfig = {
  slug: 'design-settings',
  label: 'الألوان والخطوط',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    afterChange: [purgeDesignAfterChange],
  },
  fields: inTabs([
    {
      name: 'preset',
      type: 'select',
      label: 'ألوان جاهزة',
      required: true,
      defaultValue: DESIGN_DEFAULTS.preset,
      options: [
        { label: 'كلاسيكي', value: PRESET_KEYS[0] },
        { label: 'عصري', value: PRESET_KEYS[1] },
        { label: 'جريء', value: PRESET_KEYS[2] },
      ],
      admin: {
        components: { Field: pictureChoices('preset') },
      },
    },
    {
      name: 'primaryColor',
      type: 'text',
      label: 'لونك الأساسي (اختياري)',
      admin: {
        description:
          'للروابط والأزرار. اختر لونًا غامقًا ليبقى النص واضحًا.',
        components: {
          Field: {
            path: '@/features/design/components/ColorField',
            exportName: 'ColorField',
          },
        },
      },
      validate: (value: unknown, options: { siblingData?: unknown }) =>
        validateBrandColor(
          value,
          (options.siblingData as { preset?: unknown } | undefined)?.preset,
        ),
    },
    {
      name: 'secondaryColor',
      type: 'text',
      label: 'لون التمييز (اختياري)',
      admin: {
        description:
          'لوسم «عاجل» والتصنيف المفتوح. اختر لونًا غامقًا أيضًا.',
        components: {
          Field: {
            path: '@/features/design/components/ColorField',
            exportName: 'ColorField',
          },
        },
      },
      validate: (value: unknown, options: { siblingData?: unknown }) =>
        validateBrandColor(
          value,
          (options.siblingData as { preset?: unknown } | undefined)?.preset,
        ),
    },
    {
      name: 'fontPairing',
      type: 'select',
      label: 'خط العناوين',
      required: true,
      defaultValue: DESIGN_DEFAULTS.fontPairing,
      options: [
        { label: 'عادي', value: FONT_PAIRING_KEYS[0] },
        { label: 'كوفي', value: FONT_PAIRING_KEYS[1] },
      ],
      admin: { components: { Field: pictureChoices('font') } },
    },
    {
      name: 'density',
      type: 'select',
      label: 'المسافات',
      required: true,
      defaultValue: DESIGN_DEFAULTS.density,
      options: [
        { label: 'مريح', value: DENSITY_KEYS[0] },
        { label: 'مضغوط', value: DENSITY_KEYS[1] },
      ],
      admin: { components: { Field: pictureChoices('density') } },
    },
    {
      name: 'headerStyle',
      type: 'select',
      label: 'مكان الشعار',
      required: true,
      defaultValue: DESIGN_DEFAULTS.headerStyle,
      options: [
        { label: 'على اليمين', value: HEADER_STYLE_KEYS[0] },
        { label: 'في الوسط', value: HEADER_STYLE_KEYS[1] },
      ],
      admin: { components: { Field: pictureChoices('headerStyle') } },
    },
    {
      name: 'cardStyle',
      type: 'select',
      label: 'شكل البطاقات',
      required: true,
      defaultValue: DESIGN_DEFAULTS.cardStyle,
      options: [
        { label: 'بإطار', value: CARD_STYLE_KEYS[0] },
        { label: 'بظل', value: CARD_STYLE_KEYS[1] },
        { label: 'مسطّح', value: CARD_STYLE_KEYS[2] },
      ],
      admin: { components: { Field: pictureChoices('cardStyle') } },
    },
  ]),
}
