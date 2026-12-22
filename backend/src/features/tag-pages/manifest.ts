import type { FeatureManifest } from '../types'

export const tagPagesFeature: FeatureManifest = {
  key: 'tagPages',
  title: 'صفحات الوسوم',
  flag: 'tagPages',
  dependsOn: ['tags'],
  collections: [],
  routes: ['/tag/[slug]', '/tag/[slug]/page/[page]'],
  removal: 'src/features/tag-pages/REMOVAL.md',
}
