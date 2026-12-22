import type { FeatureManifest } from '../types'

export const breakingFeature: FeatureManifest = {
  key: 'breaking',
  title: 'الأخبار العاجلة',
  flag: 'breaking',
  dependsOn: [],
  articleFields: ['breaking'],
  routes: [],
  removal: 'src/features/breaking/REMOVAL.md',
}

export { breakingFields } from './fields'
