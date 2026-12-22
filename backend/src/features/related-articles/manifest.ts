import type { FeatureManifest } from '../types'

export const relatedArticlesFeature: FeatureManifest = {
  key: 'relatedArticles',
  title: 'المقالات ذات الصلة',
  flag: 'relatedArticles',
  dependsOn: [],
  articleFields: ['relatedArticles'],
  routes: [],
  removal: 'src/features/related-articles/REMOVAL.md',
}

export { relatedArticlesFields } from './fields'
