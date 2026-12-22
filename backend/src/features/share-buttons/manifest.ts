import type { FeatureManifest } from '../types'

export const shareButtonsFeature: FeatureManifest = {
  key: 'shareButtons',
  title: 'أزرار المشاركة',
  flag: 'shareButtons',
  dependsOn: [],
  routes: [],
  removal: 'src/features/share-buttons/REMOVAL.md',
}

export * from './lib/share'
