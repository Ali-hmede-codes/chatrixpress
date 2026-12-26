import type { FeatureManifest } from '../types'

export const webhooksFeature: FeatureManifest = {
  key: 'webhooks',
  title: 'الربط الخارجي (Webhook)',
  // Each webhook has its own on/off switch, and no public page depends on it.
  flag: null,
  dependsOn: ['breaking'],
  collections: ['webhooks', 'webhook-deliveries'],
  routes: [],
  removal: 'src/features/webhooks/REMOVAL.md',
}
