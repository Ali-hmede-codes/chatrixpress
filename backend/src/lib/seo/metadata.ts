/**
 * Next.js Metadata builder (docs/21 section 2). Routes call buildMetadata with
 * the effective SEO object; no component hand-builds titles or OG tags.
 */

import type { Metadata } from 'next'

import type { EffectiveSeo } from './effective'

export function buildMetadata(seo: EffectiveSeo): Metadata {
  const metadata: Metadata = {
    title: { absolute: seo.title },
    description: seo.description,
    robots: {
      index: seo.indexable,
      follow: true,
    },
  }

  if (seo.canonical) {
    metadata.alternates = { canonical: seo.canonical }
  }
  if (seo.metaKeywords.length > 0) {
    metadata.keywords = seo.metaKeywords
  }

  const images = seo.image
    ? [
        {
          url: seo.image.url,
          width: seo.image.width,
          height: seo.image.height,
          alt: seo.image.alt || seo.title,
        },
      ]
    : undefined

  const openGraph: Record<string, unknown> = {
    title: seo.title,
    description: seo.description,
    url: seo.canonical ?? undefined,
    siteName: seo.siteName,
    locale: seo.ogLocale ?? undefined,
    type: seo.ogType,
    images,
  }

  if (seo.ogType === 'article' && seo.article) {
    openGraph.publishedTime = seo.article.publishedTime
    openGraph.modifiedTime = seo.article.modifiedTime
    openGraph.section = seo.article.section
    openGraph.tags = seo.article.tags.length > 0 ? seo.article.tags : undefined
  }

  metadata.openGraph = openGraph as Metadata['openGraph']
  metadata.twitter = {
    card: 'summary_large_image',
    title: seo.title,
    description: seo.description,
    images: seo.image ? [seo.image.url] : undefined,
  }

  return metadata
}
