import type { Metadata } from 'next'

import config from '@payload-config'
import { NotFoundPage } from '@payloadcms/next/views'

import { generateAdminPageMetadata } from '@/lib/admin-metadata'
import { importMap } from '../importMap'

type Args = {
  params: Promise<{
    segments: string[]
  }>
  searchParams: Promise<{
    [key: string]: string | string[]
  }>
}

export const generateMetadata = ({ params, searchParams }: Args) =>
  generateAdminPageMetadata({ params, searchParams })

const NotFound = ({ params, searchParams }: Args) =>
  NotFoundPage({ config, params, searchParams, importMap })

export default NotFound
