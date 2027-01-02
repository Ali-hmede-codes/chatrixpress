import '@fontsource-variable/alexandria'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource-variable/noto-kufi-arabic'
import './globals.css'

import { Suspense, type CSSProperties, type ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'
import { draftMode } from 'next/headers'

import { NavProgress } from '@/components/NavProgress'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { AdNetworkScripts } from '@/features/ads/components/AdNetworkScripts'
import { getAdSettings } from '@/features/ads/lib/server'
import { AD_SLOT_SCRIPT } from '@/features/ads/lib/slot-element'
import { networkScripts } from '@/features/ads/lib/slots'
import { buildDesignCssVariables, designDataAttributes } from '@/design/presets'
import { getDesignSettings } from '@/lib/design.server'
import { listPublicAuthors } from '@/lib/authors'
import { getFeatureFlags } from '@/lib/flags.server'
import { buildFooterColumns } from '@/lib/footer-nav'
import {
  findGlobalDoc,
  getAllCategories,
  getSiteContext,
  listPublishedPages,
} from '@/lib/public'
import { LOADING_EFFECT_SCRIPT } from '@/lib/loading-effect'
import { READER_SIZE_SCRIPT } from '@/lib/reader-size'
import { resolveSiteIcons, SITE_MANIFEST_PATH } from '@/lib/site-icons'

// Public pages are rendered dynamically on the origin and cached at the edge
// (docs/09, ADR-0002). Reading globals must never be baked at build time.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getSiteContext()
  const { siteName, siteDescription } = ctx.site
  return {
    metadataBase: new URL(ctx.baseUrl),
    title: {
      default: siteName,
      template: `%s | ${siteName}`,
    },
    description: siteDescription,
    applicationName: siteName,
    manifest: SITE_MANIFEST_PATH,
    icons: resolveSiteIcons(ctx.rawSite?.favicon),
    openGraph: {
      siteName,
      type: 'website',
      locale: ctx.ogLocale ?? undefined,
    },
    formatDetection: { telephone: false, email: false, address: false },
  }
}

export async function generateViewport(): Promise<Viewport> {
  const design = await getDesignSettings()
  const tokens = buildDesignCssVariables(design)
  return {
    width: 'device-width',
    initialScale: 1,
    colorScheme: 'light',
    themeColor: tokens['--color-bg'],
  }
}

export default async function FrontendLayout({
  children,
  panel,
}: {
  children: ReactNode
  /** An article opened over the page; see `@panel`. */
  panel: ReactNode
}) {
  const [
    design,
    flags,
    ctx,
    header,
    footer,
    categories,
    pages,
    authors,
    adSettings,
    draft,
  ] = await Promise.all([
    getDesignSettings(),
    getFeatureFlags(),
    getSiteContext(),
    findGlobalDoc('header'),
    findGlobalDoc('footer'),
    getAllCategories(),
    listPublishedPages(),
    listPublicAuthors(1),
    getAdSettings(),
    draftMode(),
  ])
  const adNetwork = draft.isEnabled ? null : networkScripts(adSettings)

  const cssVariables = buildDesignCssVariables(design) as CSSProperties
  const dataAttributes = designDataAttributes(design)
  const siteName = ctx.site.siteName
  const siteDescription = ctx.site.siteDescription

  return (
    <html
      lang="ar"
      dir="rtl"
      style={cssVariables}
      {...dataAttributes}
      // The scripts below may add data-reader-size and data-opening before React starts.
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: READER_SIZE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LOADING_EFFECT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: AD_SLOT_SCRIPT }} />
        <a href="#main" className="skip-link">
          تجاوز إلى المحتوى
        </a>
        <SiteHeader
          siteName={siteName}
          siteDescription={siteDescription}
          header={header}
          footer={footer}
          flags={flags}
          categories={categories}
        />
        {children}
        <SiteFooter
          siteName={siteName}
          siteDescription={siteDescription}
          footer={footer}
          columns={buildFooterColumns({
            footer,
            categories,
            pages,
            flags,
            hasAuthors: authors.length > 0,
          })}
        />
        {adNetwork ? <AdNetworkScripts {...adNetwork} /> : null}
        {panel}
        <Suspense>
          <NavProgress />
        </Suspense>
      </body>
    </html>
  )
}
