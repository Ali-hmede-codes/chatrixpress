import type { FeatureFlagKey } from '../lib/flags'

/**
 * Feature module contract (docs/19-modular-features-and-removal.md).
 * Modules are registered explicitly in src/features/registry.ts. There is no
 * dynamic loader: if a module is not in the registry, it is not active.
 */
export type FeatureKey =
  | 'tags'
  | 'tagPages'
  | 'trending'
  | 'trendingPage'
  | 'breaking'
  | 'search'
  | 'contactForm'
  | 'relatedArticles'
  | 'shareButtons'
  | 'readingTime'
  | 'webhooks'
  | 'ads'
  | 'newsBrief'
  | 'stories'

export type FeatureManifest = {
  /** Unique module key, matches the directory/vertical slice name. */
  key: FeatureKey
  /** Arabic title shown in docs/admin notes. */
  title: string
  /** Feature flag in the `feature-flags` global; null for non-toggleable modules. */
  flag: FeatureFlagKey | null
  /** Other modules whose lib/public helpers this module may rely on. */
  dependsOn: FeatureKey[]
  /** Collections/globals owned or extended by this module (documentation/removal hint). */
  collections?: string[]
  /** Article field names contributed through the `articleFields` slot. */
  articleFields?: string[]
  /** Public route wrappers owned by the module (thin files under src/app). */
  routes?: string[]
  /** Registry slot contributions documented for removal (docs/19 section 2). */
  slots?: {
    articleFields?: string[]
    articleExtras?: string[]
    homepageSections?: string[]
    pageBlocks?: string[]
    sitemapProviders?: string[]
    schemaProviders?: string[]
    purgeContributors?: string[]
  }
  /** Link to removal notes. */
  removal: string
}
