'use client'

import { useConfig, useListQuery } from '@payloadcms/ui'
import Link from 'next/link'
import { useState } from 'react'

type UserItem = {
  email?: string | null
  id: number | string
  jobTitle?: string | null
  name?: string | null
  role?: string | null
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'مسؤول',
  author: 'كاتب',
}

/**
 * Card view for the admin Users tab. Payload's table remains underneath for
 * table mode and for any future relation-picker use.
 */
export function UserGallery() {
  const { data } = useListQuery()
  const { config } = useConfig()
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const docs = (data?.docs ?? []) as unknown as UserItem[]

  if (docs.length === 0) return null

  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const total = data?.totalDocs ?? docs.length

  return (
    <section className="cp-user-gallery" data-view={view} aria-label="المستخدمون">
      <div className="cp-user-gallery__header">
        <div>
          <strong>المستخدمون: {total}</strong>
          <span>
            {view === 'cards'
              ? 'اضغط على أي مستخدم لتعديل دوره أو بياناته العامة.'
              : 'وضع الجدول: يمكنك تحديد عدة مستخدمين للإجراءات الجماعية.'}
          </span>
        </div>
        <div className="cp-user-gallery__actions">
          <button
            aria-pressed={view === 'table'}
            className="cp-user-gallery__toggle"
            type="button"
            onClick={() => setView((current) => (current === 'cards' ? 'table' : 'cards'))}
          >
            {view === 'cards' ? 'عرض الجدول' : 'عرض البطاقات'}
          </button>
        </div>
      </div>

      {view === 'cards' ? (
        <div className="cp-user-grid">
          {docs.map((doc) => {
            const name = doc.name?.trim() || doc.email?.trim() || 'مستخدم'
            const role = doc.role || 'author'
            const initial = Array.from(name)[0] || 'م'
            return (
              <Link
                key={doc.id}
                aria-label={`تعديل المستخدم: ${name}`}
                className="cp-user-card"
                href={`${adminRoute}/collections/users/${encodeURIComponent(String(doc.id))}`}
              >
                <span
                  aria-hidden="true"
                  className={`cp-user-card__avatar cp-user-card__avatar--${role === 'admin' ? 'admin' : 'author'}`}
                >
                  {initial}
                </span>
                <span className="cp-user-card__body">
                  <span className="cp-user-card__heading">
                    <strong>{name}</strong>
                    <span
                      className={`cp-user-card__role cp-user-card__role--${role === 'admin' ? 'admin' : 'author'}`}
                    >
                      {ROLE_LABELS[role] || 'كاتب'}
                    </span>
                  </span>
                  {doc.email ? (
                    <span className="cp-user-card__email" dir="ltr">
                      {doc.email}
                    </span>
                  ) : null}
                  {doc.jobTitle ? (
                    <span className="cp-user-card__job">{doc.jobTitle}</span>
                  ) : null}
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
