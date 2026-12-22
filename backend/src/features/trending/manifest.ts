import type { FeatureManifest } from '../types'

export const trendingFeature: FeatureManifest = {
  key: 'trending',
  title: 'الرائج الآن (تحريري)',
  flag: 'trending',
  dependsOn: [],
  articleFields: ['trending', 'trendingUntil'],
  routes: [],
  removal: 'src/features/trending/REMOVAL.md',
}

export { trendingFields } from './fields'
export { TRENDING_HOME_LIMIT, TRENDING_PAGE_SIZE, TRENDING_WINDOW_HOURS, getTrendingExpiry, isTrendingActive, paginate, selectActiveTrending, selectHomepageTrending, selectTrendingPage } from './lib/trending'
