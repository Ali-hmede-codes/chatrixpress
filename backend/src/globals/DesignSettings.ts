import type { Field, GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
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

const ADVANCED_DESIGN_FIELDS = new Set([
  'fontPairing',
  'density',
  'headerStyle',
  'cardStyle',
])

function withAdvancedDesignFields(fields: Field[]): Field[] {
  const primary = fields.filter(
    (field) => !('name' in field) || !ADVANCED_DESIGN_FIELDS.has(String(field.name)),
  )
  const advanced = fields.filter(
    (field) => 'name' in field && ADVANCED_DESIGN_FIELDS.has(String(field.name)),
  )
  return [
    ...primary,
    {
      type: 'collapsible',
      label: 'خيارات إضافية',
      admin: {
        initCollapsed: true,
        description: 'تنسيقات أقل استخدامًا للموقع. يمكنك تجاهلها واستخدام الإعداد الافتراضي.',
      },
      fields: advanced,
    },
  ]
}

export const DesignSettings: GlobalConfig = {
  slug: 'design-settings',
  label: 'إعدادات التصميم',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'اختر نمطًا لونيًا جاهزًا، ويمكنك تخصيص اللون الأساسي والثانوي بألوانك مع الحفاظ على تباين مناسب. لا يوجد محرر CSS أو HTML مخصص. الحفظ يطبّق التصميم على كل الصفحات بعد مسح الكاش.',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    afterChange: [purgeDesignAfterChange],
  },
  fields: withAdvancedDesignFields([
    {
      name: 'preset',
      type: 'select',
      label: 'النمط اللوني',
      required: true,
      defaultValue: DESIGN_DEFAULTS.preset,
      options: [
        { label: 'كلاسيكي', value: PRESET_KEYS[0] },
        { label: 'عصري', value: PRESET_KEYS[1] },
        { label: 'جريء', value: PRESET_KEYS[2] },
      ],
      admin: {
        description: 'كلاسيكي: صحيفة هادئة. عصري: بطاقات مستديرة وروابط زرقاء. جريء: عناوين داكنة وورق دافئ ولمسة حمراء.',
      },
    },
    {
      name: 'primaryColor',
      type: 'text',
      label: 'اللون الأساسي المخصص',
      admin: {
        description:
          'لون الروابط والأزرار والعناصر الأساسية. اتركه فارغًا لاستخدام لون النمط. استخدم منتقي اللون أو اكتب لونًا بصيغة #RRGGBB؛ يجب أن يحقق تباينًا كافيًا مع خلفية الموقع.',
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
      label: 'اللون الثانوي المخصص',
      admin: {
        description:
          'لون التمييز: شرائح التصنيف النشطة ووسوم العاجل والعناصر الثانوية. اتركه فارغًا لاستخدام لون النمط. استخدم منتقي اللون أو اكتب لونًا بصيغة #RRGGBB؛ يجب أن يحقق تباينًا كافيًا مع خلفية الموقع.',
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
      label: 'اقتران الخطوط',
      required: true,
      defaultValue: DESIGN_DEFAULTS.fontPairing,
      options: [
        { label: 'خط واحد (Noto Sans Arabic)', value: FONT_PAIRING_KEYS[0] },
        { label: 'عناوين كوفية (Noto Kufi Arabic + Noto Sans Arabic)', value: FONT_PAIRING_KEYS[1] },
      ],
    },
    {
      name: 'density',
      type: 'select',
      label: 'كثافة الصفحة',
      required: true,
      defaultValue: DESIGN_DEFAULTS.density,
      options: [
        { label: 'مريح', value: DENSITY_KEYS[0] },
        { label: 'مضغوط', value: DENSITY_KEYS[1] },
      ],
    },
    {
      name: 'headerStyle',
      type: 'select',
      label: 'نمط الترويسة',
      required: true,
      defaultValue: DESIGN_DEFAULTS.headerStyle,
      options: [
        { label: 'قياسي', value: HEADER_STYLE_KEYS[0] },
        { label: 'موسّط', value: HEADER_STYLE_KEYS[1] },
      ],
    },
    {
      name: 'cardStyle',
      type: 'select',
      label: 'نمط البطاقات',
      required: true,
      defaultValue: DESIGN_DEFAULTS.cardStyle,
      options: [
        { label: 'بإطار', value: CARD_STYLE_KEYS[0] },
        { label: 'بظل', value: CARD_STYLE_KEYS[1] },
        { label: 'مسطّح', value: CARD_STYLE_KEYS[2] },
      ],
    },
  ]),
}
