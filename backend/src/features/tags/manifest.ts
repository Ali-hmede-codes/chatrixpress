import type { FeatureManifest } from '../types'

export const tagsFeature: FeatureManifest = {
  key: 'tags',
  title: 'الوسوم والكلمات المفتاحية',
  flag: 'tags',
  dependsOn: [],
  collections: ['tags'],
  articleFields: ['tags'],
  routes: [],
  removal: 'src/features/tags/REMOVAL.md',
}
