import type { FeatureManifest } from '../types'

export const trendingPageFeature: FeatureManifest = {
  key: 'trendingPage',
  title: 'صفحة رائج الآن',
  flag: 'trendingPage',
  dependsOn: ['trending'],
  routes: ['/trending', '/trending/page/[page]'],
  removal: 'src/features/trending/REMOVAL.md',
}
