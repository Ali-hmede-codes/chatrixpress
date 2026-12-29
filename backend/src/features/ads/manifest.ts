import type { FeatureManifest } from '../types'

export const adsFeature: FeatureManifest = {
  key: 'ads',
  title: 'الإعلانات',
  // Its on/off switch is `adsEnabled`, next to the other ad settings.
  flag: null,
  dependsOn: [],
  collections: ['campaigns', 'campaign-images', 'monetization'],
  routes: ['/ads.txt'],
  removal: 'src/features/ads/REMOVAL.md',
}
