import type { Metadata } from 'next'

import config from '@payload-config'
import { generatePageMetadata as payloadGeneratePageMetadata } from '@payloadcms/next/views'

import { getAdminSiteBrand } from '@/components/admin/site-brand.server'
import { localizeAdminMetadata } from './admin-metadata-pure'
import { resolveSiteIcons } from './site-icons'

export { localizeAdminMetadata }

type AdminMetadataArgs = {
  params: Promise<{
    segments: string[]
  }>
  searchParams: Promise<{
    [key: string]: string | string[]
  }>
}

export async function generateAdminPageMetadata({
  params,
  searchParams,
}: AdminMetadataArgs): Promise<Metadata> {
  const [metadata, brand] = await Promise.all([
    payloadGeneratePageMetadata({ config, params, searchParams }),
    getAdminSiteBrand(),
  ])
  return {
    ...localizeAdminMetadata(metadata, brand.name),
    icons: resolveSiteIcons(brand.favicon),
  }
}
