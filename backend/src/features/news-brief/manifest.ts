import type { FeatureManifest } from '../types'

export const newsBriefFeature: FeatureManifest = {
  key: 'newsBrief',
  title: 'موجز الأخبار',
  // Its on/off switch is `enabled`, next to its other settings.
  flag: null,
  dependsOn: ['breaking', 'webhooks'],
  collections: ['news-brief', 'news-briefs'],
  routes: [],
  slots: { homepageSections: ['NewsBriefSection'] },
  removal: 'src/features/news-brief/REMOVAL.md',
}
