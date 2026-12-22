import type { Payload } from 'payload'

import { getUserRole } from '@/access'
import {
  AdminNavClient,
  type AdminNavGroup,
  type AdminNavRole,
} from './AdminNavClient'
import { getAdminSiteBrand } from './site-brand.server'

const ADMIN_GROUPS: AdminNavGroup[] = [
  {
    links: [{ href: '/admin', label: 'لوحة التحكم', iconId: 'nav-dashboard' }],
  },
  {
    label: 'المحتوى',
    links: [
      {
        href: '/admin/collections/articles',
        label: 'المقالات',
        iconId: 'nav-articles',
      },
      { href: '/admin/collections/media', label: 'الوسائط', iconId: 'nav-media' },
      { href: '/admin/collections/videos', label: 'الفيديوهات', iconId: 'nav-videos' },
      {
        href: '/admin/collections/categories',
        label: 'التصنيفات',
        iconId: 'nav-categories',
      },
      { href: '/admin/collections/tags', label: 'الوسوم', iconId: 'nav-tags' },
      { href: '/admin/collections/pages', label: 'الصفحات', iconId: 'nav-pages' },
    ],
  },
  {
    label: 'الموقع',
    links: [
      {
        href: '/admin/globals/homepage',
        label: 'الصفحة الرئيسية',
        iconId: 'nav-global-homepage',
      },
      {
        href: '/admin/globals/breaking-news',
        label: 'الأخبار العاجلة',
        iconId: 'nav-global-breaking-news',
      },
      { href: '/admin/globals/header', label: 'الترويسة', iconId: 'nav-global-header' },
      { href: '/admin/globals/footer', label: 'التذييل', iconId: 'nav-global-footer' },
    ],
  },
  {
    label: 'الإعدادات',
    links: [
      {
        href: '/admin/globals/site-settings',
        label: 'إعدادات الموقع',
        iconId: 'nav-global-site-settings',
      },
      {
        href: '/admin/globals/design-settings',
        label: 'إعدادات التصميم',
        iconId: 'nav-global-design-settings',
      },
      {
        href: '/admin/globals/feature-flags',
        label: 'مزايا الموقع',
        iconId: 'nav-global-feature-flags',
      },
    ],
  },
  {
    label: 'الإدارة',
    links: [
      { href: '/admin/collections/users', label: 'المستخدمون', iconId: 'nav-users' },
      { href: '/admin/collections/forms', label: 'النماذج', iconId: 'nav-forms' },
      {
        href: '/admin/collections/form-submissions',
        label: 'رسائل النماذج',
        iconId: 'nav-form-submissions',
      },
      { href: '/admin/collections/search', label: 'فهرس البحث', iconId: 'nav-search' },
      {
        href: '/admin/collections/redirects',
        label: 'التحويلات',
        iconId: 'nav-redirects',
      },
    ],
  },
]

const AUTHOR_GROUPS: AdminNavGroup[] = [
  {
    links: [
      {
        href: '/admin/collections/articles',
        label: 'المقالات',
        iconId: 'nav-articles',
      },
    ],
  },
]

type AdminNavUser = {
  name?: unknown
  role?: unknown
} | null

type AdminNavProps = {
  payload?: Payload
  user?: AdminNavUser
}

/**
 * Custom Payload admin navigation. Admins keep every content/settings tab,
 * grouped for scanning; authors get a single Articles workspace instead of the
 * Payload default's mixed media/category/tag navigation.
 */
export async function AdminNav({ payload, user }: AdminNavProps) {
  const brand = await getAdminSiteBrand(payload)
  const role: AdminNavRole = getUserRole(user) === 'admin' ? 'admin' : 'author'
  const userName =
    typeof user?.name === 'string' && user.name.trim() ? user.name.trim() : ''

  return (
    <AdminNavClient
      brandName={brand.name}
      panelLabel={brand.panel}
      siteHref={brand.siteHref}
      role={role}
      userName={userName}
      groups={role === 'admin' ? ADMIN_GROUPS : AUTHOR_GROUPS}
    />
  )
}
