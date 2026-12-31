import { APIError } from 'payload'
import type {
  Field,
  GlobalAfterChangeHook,
  GlobalBeforeChangeHook,
  GlobalConfig,
} from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  FEATURE_FLAG_KEYS,
  FEATURE_FLAG_LABELS,
  resolveFeatureFlags,
  validateFeatureFlagDependencies,
  type FeatureFlagKey,
} from '../lib/flags'
import { purgeEverything } from '../lib/cloudflare'

/** Validate dependencies on the effective flag combination before saving. */
export const validateFlagDependencies: GlobalBeforeChangeHook = ({ data, originalDoc }) => {
  if (!data) return data
  const merged = { ...(originalDoc ?? {}), ...data }
  const error = validateFeatureFlagDependencies(merged)
  if (error) throw new APIError(error.message, 400)
  return data
}

/** Toggling flags changes public surfaces everywhere, so purge everything. */
export const purgeFlagsAfterChange: GlobalAfterChangeHook = async ({ doc }) => {
  try {
    const result = await purgeEverything()
    if (!result.ok) console.error('[flags] purgeEverything failed after feature-flags save.')
  } catch (error) {
    console.error('[flags] purgeEverything failed after feature-flags save.', error)
  }
  return doc
}

const PRIMARY_FEATURE_FLAGS: FeatureFlagKey[] = [
  'search',
  'contactForm',
  'tags',
  'breaking',
  'trending',
  'stories',
]

function flagField(key: FeatureFlagKey): Field {
  return {
    name: key,
    type: 'checkbox',
    label: FEATURE_FLAG_LABELS[key].label,
    defaultValue: true,
    admin: {
      description: FEATURE_FLAG_LABELS[key].description,
    },
  }
}

function featureFlagFields(): Field[] {
  const advanced = FEATURE_FLAG_KEYS.filter(
    (key): key is FeatureFlagKey => !PRIMARY_FEATURE_FLAGS.includes(key),
  )
  return [
    ...PRIMARY_FEATURE_FLAGS.map(flagField),
    {
      type: 'collapsible',
      label: 'إعدادات إضافية',
      admin: {
        initCollapsed: true,
        description: 'خيارات أقل استخدامًا. افتحها عند الحاجة فقط.',
      },
      fields: advanced.map(flagField),
    },
  ]
}

export const FeatureFlags: GlobalConfig = {
  slug: 'feature-flags',
  label: 'مزايا الموقع',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'مفاتيح تشغيل المزايا. إيقاف ميزة يخفيها من الموقع دون حذف بياناتها. الحقول الأكثر استخدامًا ظاهرة، وبقية الخيارات داخل «إعدادات إضافية».',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    beforeChange: [validateFlagDependencies],
    afterChange: [purgeFlagsAfterChange],
  },
  fields: featureFlagFields(),
}

export { resolveFeatureFlags }
