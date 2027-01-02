import { SetStepNav } from '@payloadcms/ui'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { getUserRole } from '@/access'
import { SettingsSearch } from './SettingsSearch'

/** One page with every setting, at /admin/settings (ADR-0041). Admins only. */
export function SettingsHome({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { locale, permissions, req, visibleEntities } = initPageResult
  const role = getUserRole(req.user)
  if (role !== 'admin') {
    redirect(role === 'author' ? '/admin/collections/articles' : '/admin/login')
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={{
        collections: visibleEntities.collections,
        globals: visibleEntities.globals,
      }}
    >
      <SetStepNav nav={[{ label: 'كل الإعدادات' }]} />
      <main className="cp-settings">
        <header>
          <h1>كل الإعدادات</h1>
        </header>
        <SettingsSearch />
      </main>
    </DefaultTemplate>
  )
}
