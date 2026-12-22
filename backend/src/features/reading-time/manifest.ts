import type { FeatureManifest } from '../types'

export const readingTimeFeature: FeatureManifest = {
  key: 'readingTime',
  title: 'زمن القراءة',
  flag: 'readingTime',
  dependsOn: [],
  routes: [],
  removal: 'src/features/reading-time/REMOVAL.md',
}

export * from './lib/readingTime'
