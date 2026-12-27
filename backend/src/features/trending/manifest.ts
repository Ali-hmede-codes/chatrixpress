import type { FeatureManifest } from '../types'

export const trendingFeature: FeatureManifest = {
  key: 'trending',
  title: 'رائج الآن',
  flag: 'trending',
  dependsOn: [],
  articleFields: ['trending', 'trendingUntil'],
  routes: [],
  removal: 'src/features/trending/REMOVAL.md',
}

export { trendingFields } from './fields'
export {
  TRENDING_HOME_LIMIT,
  TRENDING_MODE_OPTIONS,
  TRENDING_PAGE_SIZE,
  TRENDING_WINDOW_HOURS,
  getTrendingExpiry,
  isTrendingActive,
  normalizeTrendingMode,
  paginate,
  rankAutomaticTrending,
  selectHomepageTrending,
  selectManualTrending,
  selectTrending,
} from './lib/trending'
