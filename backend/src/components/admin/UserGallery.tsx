'use client'

import { ListShell, RecordCard, useAdminList } from './ListShell'

type UserItem = {
  email?: string | null
  id: number | string
  jobTitle?: string | null
  name?: string | null
  role?: string | null
}

/** Card view for the Users tab; table mode keeps selection and bulk actions. */
export function UserGallery() {
  const { docs, total, adminRoute } = useAdminList<UserItem>()
  if (docs.length === 0) return null

  return (
    <ListShell summary={`المستخدمون: ${total}`}>
      {docs.map((doc) => {
        const name = doc.name?.trim() || doc.email?.trim() || 'مستخدم'
        const isAdmin = doc.role === 'admin'
        return (
          <RecordCard
            key={doc.id}
            href={`${adminRoute}/collections/users/${encodeURIComponent(String(doc.id))}`}
            label={`تعديل المستخدم: ${name}`}
            lead={Array.from(name)[0] || 'م'}
            title={name}
            badge={isAdmin ? 'مسؤول' : 'كاتب'}
            badgeTone={isAdmin ? 'primary' : 'neutral'}
          >
            {doc.jobTitle ? <span className="cp-card__line">{doc.jobTitle}</span> : null}
            {doc.email ? (
              <span className="cp-card__meta">
                <bdi dir="ltr">{doc.email}</bdi>
              </span>
            ) : null}
          </RecordCard>
        )
      })}
    </ListShell>
  )
}
