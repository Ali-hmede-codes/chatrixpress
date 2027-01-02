'use client'

import { Link } from '@payloadcms/ui'
import { ChevronLeft, Search } from 'lucide-react'
import { useState } from 'react'

import { normalizeArabic } from '@/lib/arabic'
import { AdminIcon } from './AdminIcon'
import { SETTINGS_GROUPS } from './settings-links'

/** The settings cards, filtered by what the admin wants to change. */
export function SettingsSearch() {
  const [query, setQuery] = useState('')
  const words = normalizeArabic(query).split(' ').filter(Boolean)
  const groups = SETTINGS_GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((link) => {
      const text = normalizeArabic(`${link.label} ${link.description} ${link.keywords}`)
      return words.every((word) => text.includes(word))
    }),
  })).filter((group) => group.links.length > 0)

  return (
    <>
      <label className="cp-settings__search">
        <Search size={20} strokeWidth={2} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ماذا تريد أن تغيّر؟ مثال: الشعار"
          aria-label="ابحث في الإعدادات"
        />
      </label>

      {groups.map((group) => (
        <section key={group.label} className="cp-settings__group">
          <h2>{group.label}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="cp-settings__card" prefetch={false}>
                  <span className="cp-settings__icon">
                    <AdminIcon name={link.icon} />
                  </span>
                  <span className="cp-settings__copy">
                    <strong>{link.label}</strong>
                    <small>{link.description}</small>
                  </span>
                  <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="cp-muted" role="status">
        {groups.length === 0 ? 'لا يوجد إعداد بهذا الاسم. جرّب كلمة أخرى.' : ''}
      </p>
    </>
  )
}
