import { adsFeature } from './ads/manifest'
import { breakingFeature } from './breaking/manifest'
import { contactFormFeature } from './contact-form/manifest'
import { FEATURE_FLAG_KEYS, isFeatureFlagKey } from '../lib/flags'
import { newsBriefFeature } from './news-brief/manifest'
import { readingTimeFeature } from './reading-time/manifest'
import { relatedArticlesFeature } from './related-articles/manifest'
import { searchFeature } from './search/manifest'
import { shareButtonsFeature } from './share-buttons/manifest'
import { storiesFeature } from './stories/manifest'
import { tagPagesFeature } from './tag-pages/manifest'
import { tagsFeature } from './tags/manifest'
import { trendingFeature } from './trending/manifest'
import { trendingPageFeature } from './trending-page/manifest'
import { webhooksFeature } from './webhooks/manifest'
import type { FeatureManifest } from './types'

/**
 * Static feature registry (docs/19). There is no dynamic loader: if a module
 * is not in this list it is not active. Schema for optional modules stays
 * registered even when its flag is off; flags only hide public surfaces.
 */
export const FEATURE_MODULES: readonly FeatureManifest[] = [
  searchFeature,
  contactFormFeature,
  tagsFeature,
  tagPagesFeature,
  breakingFeature,
  trendingFeature,
  trendingPageFeature,
  relatedArticlesFeature,
  shareButtonsFeature,
  readingTimeFeature,
  webhooksFeature,
  adsFeature,
  newsBriefFeature,
  storiesFeature,
]

/** Modules whose database collections/fields must always be registered. */
export const SCHEMA_FEATURE_KEYS = ['tags', 'trending'] as const

export function getFeatureManifest(key: string): FeatureManifest | null {
  return FEATURE_MODULES.find((module) => module.key === key) ?? null
}

/**
 * Validate the registry contract: unique keys, valid flag references, valid
 * dependencies (including flag dependencies), and removal notes. Returns a
 * list of Arabic/English validation errors (empty = valid).
 */
export function validateFeatureRegistry(
  modules: readonly FeatureManifest[] = FEATURE_MODULES,
): string[] {
  const errors: string[] = []
  const keys = new Set<string>()
  for (const module of modules) {
    if (!module.key) errors.push('وحدة بلا مفتاح.')
    if (keys.has(module.key)) errors.push(`مفتاح وحدة مكرر: ${module.key}`)
    keys.add(module.key)
    if (module.flag !== null && !isFeatureFlagKey(module.flag)) {
      errors.push(`مفتاح ميزة غير معروف (${module.key}): ${String(module.flag)}`)
    }
    if (!module.removal) errors.push(`وحدة بلا ملاحظات إزالة: ${module.key}`)
  }
  for (const module of modules) {
    for (const dep of module.dependsOn) {
      if (!keys.has(dep)) {
        errors.push(`وحدة (${module.key}) تعتمد على وحدة غير مسجلة: ${dep}`)
      }
      if (dep === module.key) {
        errors.push(`وحدة (${module.key}) تعتمد على نفسها.`)
      }
    }
  }
  for (const flag of FEATURE_FLAG_KEYS) {
    const owner = modules.find((module) => module.flag === flag)
    if (!owner) errors.push(`مفتاح الميزة (${flag}) غير مرتبط بأي وحدة.`)
  }
  return errors
}
