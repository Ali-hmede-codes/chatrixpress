import type { FeatureManifest } from '../types'

export const searchFeature: FeatureManifest = {
  key: 'search',
  title: 'البحث في الموقع',
  flag: 'search',
  dependsOn: [],
  collections: ['search'],
  routes: ['/search'],
  removal: 'src/features/search/REMOVAL.md',
}

export {
  SEARCH_PAGE_SIZE,
  SEARCH_PRIORITY_DEFAULT,
  SEARCH_PRIORITY_FEATURED,
  SEARCH_PRIORITY_TRENDING,
} from './lib/search'
