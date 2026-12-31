import type { FeatureManifest } from '../types'

export const storiesFeature: FeatureManifest = {
  key: 'stories',
  title: 'القصص',
  flag: 'stories',
  dependsOn: [],
  collections: ['stories'],
  routes: ['/stories', '/stories/page/[page]'],
  slots: { homepageSections: ['StoriesSection'], sitemapProviders: ['/stories'] },
  removal: 'src/features/stories/REMOVAL.md',
}
