import type { Payload } from 'payload'

import { getUserRole } from '@/access'
import {
  AdminNavClient,
  type AdminNavGroup,
  type AdminNavRole,
} from './AdminNavClient'
import { SETTINGS_HREF } from './settings-links'
import { getAdminSiteBrand } from './site-brand.server'

/** Daily work only. Every other screen is on the settings page (settings-links.ts). */
const ADMIN_GROUPS: AdminNavGroup[] = [
  {
    links: [{ href: '/admin', label: 'لوحة التحكم', iconId: 'nav-dashboard' }],
  },
  {
    label: 'المحتوى',
    links: [
      { href: '/admin/collections/articles', label: 'المقالات', iconId: 'nav-articles' },
      {
        href: '/admin/globals/breaking-news',
        label: 'الأخبار العاجلة',
        iconId: 'nav-global-breaking-news',
      },
      { href: '/admin/collections/stories', label: 'القصص', iconId: 'nav-stories' },
      { href: '/admin/collections/media', label: 'الصور', iconId: 'nav-media' },
      { href: '/admin/collections/videos', label: 'الفيديوهات', iconId: 'nav-videos' },
    ],
  },
  {
    label: 'التنظيم',
    links: [
      { href: '/admin/collections/categories', label: 'التصنيفات', iconId: 'nav-categories' },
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
      { href: '/admin/collections/campaigns', label: 'إعلاناتي', iconId: 'nav-campaigns' },
      {
        href: '/admin/collections/form-submissions',
        label: 'رسائل الزوار',
        iconId: 'nav-form-submissions',
      },
      { href: SETTINGS_HREF, label: 'كل الإعدادات', iconId: 'nav-settings' },
    ],
  },
]

type AdminNavUser = {
  id?: unknown
  name?: unknown
  role?: unknown
} | null

type AdminNavProps = {
  payload?: Payload
  user?: AdminNavUser
}

/**
 * Custom Payload admin navigation. Admins get daily content plus one link to
 * the settings page; authors get Articles, their stories (ADR-0039), and the two
 * self-service areas of ADR-0028 (breaking headlines and their own profile).
 */
export async function AdminNav({ payload, user }: AdminNavProps) {
  const brand = await getAdminSiteBrand(payload)
  const role: AdminNavRole = getUserRole(user) === 'admin' ? 'admin' : 'author'
  const userName =
    typeof user?.name === 'string' && user.name.trim() ? user.name.trim() : ''
  const userId =
    typeof user?.id === 'string' || typeof user?.id === 'number' ? String(user.id) : null
  const profileHref =
    role === 'author' && userId ? `/admin/collections/users/${userId}` : '/admin/account'
  const authorGroups: AdminNavGroup[] = [
    {
      links: [
        {
          href: '/admin/collections/articles',
          label: 'المقالات',
          iconId: 'nav-articles',
        },
      ],
    },
    {
      label: 'مساحة الكاتب',
      links: [
        { href: '/admin/collections/stories', label: 'القصص', iconId: 'nav-stories' },
        {
          href: '/admin/globals/breaking-news',
          label: 'الأخبار العاجلة',
          iconId: 'nav-global-breaking-news',
        },
        {
          href: profileHref,
          label: 'ملفي الشخصي',
          iconId: 'nav-users',
        },
      ],
    },
  ]

  return (
    <AdminNavClient
      brandName={brand.name}
      panelLabel={brand.panel}
      siteHref={brand.siteHref}
      role={role}
      userName={userName}
      profileHref={profileHref}
      groups={role === 'admin' ? ADMIN_GROUPS : authorGroups}
    />
  )
}
