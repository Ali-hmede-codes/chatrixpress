import { APIError } from 'payload'
import type {
  Field,
  GlobalAfterChangeHook,
  GlobalBeforeChangeHook,
  GlobalConfig,
} from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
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

const FLAG_TABS: Array<{ label: string; flags: FeatureFlagKey[] }> = [
  { label: 'الأخبار', flags: ['breaking', 'trending', 'trendingPage', 'stories'] },
  { label: 'صفحة المقال', flags: ['shareButtons', 'relatedArticles', 'readingTime'] },
  { label: 'الموقع', flags: ['search', 'contactForm', 'tags', 'tagPages'] },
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

export const FeatureFlags: GlobalConfig = {
  slug: 'feature-flags',
  label: 'تشغيل المزايا',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'إيقاف ميزة يخفيها من الموقع ولا يحذف بياناتها.',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    beforeChange: [validateFlagDependencies],
    afterChange: [purgeFlagsAfterChange],
  },
  fields: [
    {
      type: 'tabs',
      tabs: FLAG_TABS.map(({ label, flags }) => ({ label, fields: flags.map(flagField) })),
    },
  ],
}

export { resolveFeatureFlags }
