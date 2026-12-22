import type { FeatureManifest } from '../types'

export const contactFormFeature: FeatureManifest = {
  key: 'contactForm',
  title: 'نموذج التواصل',
  flag: 'contactForm',
  dependsOn: [],
  collections: ['forms', 'form-submissions'],
  routes: [],
  removal: 'src/features/contact-form/REMOVAL.md',
}
