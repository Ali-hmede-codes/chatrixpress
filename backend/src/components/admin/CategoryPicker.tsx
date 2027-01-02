'use client'

import {
  FieldDescription,
  FieldError,
  FieldLabel,
  useAuth,
  useDocumentDrawer,
  useField,
} from '@payloadcms/ui'
import { Check, Plus } from 'lucide-react'
import type { RelationshipFieldClientComponent } from 'payload'

import { relationIdOf, useCategories, type AdminCategory } from './useCategories'

/** The chosen category and its parents, top level first. */
function trailOf(id: string | null, byId: Map<string, AdminCategory>): AdminCategory[] {
  const trail: AdminCategory[] = []
  let current = id ? byId.get(id) : undefined
  while (current && !trail.includes(current)) {
    trail.unshift(current)
    current = current.parent === null ? undefined : byId.get(String(current.parent))
  }
  return trail
}

/**
 * The article's category as buttons: main categories first, then the
 * subcategories of the one that was tapped. Nothing to search or scroll.
 */
export const CategoryPicker: RelationshipFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, showError, errorMessage, disabled } = useField<unknown>({ path })
  const { categories, failed, reload } = useCategories()
  const { permissions } = useAuth()
  const [CategoryDrawer, , { openDrawer }] = useDocumentDrawer({ collectionSlug: 'categories' })

  const locked = Boolean(readOnly || disabled)
  const canCreate = Boolean(permissions?.collections?.categories?.create) && !locked
  const selected = relationIdOf(value)
  const list = categories ?? []
  const byId = new Map(list.map((category) => [String(category.id), category]))
  const trail = trailOf(selected, byId)

  const childrenOf = (parent: AdminCategory | null) =>
    list.filter((category) =>
      parent
        ? String(category.parent) === String(parent.id)
        : category.parent === null || !byId.has(String(category.parent)),
    )
  const rows = [null, ...trail]
    .map((parent, level) => ({ parent, level, options: childrenOf(parent) }))
    .filter((row) => row.options.length > 0)

  return (
    <div className={`field-type cp-picker${showError ? ' error' : ''}`} id={`field-${path}`}>
      <FieldLabel label={field.label} path={path} required />
      {failed ? (
        <button type="button" className="cp-button" onClick={() => void reload()}>
          تعذّر تحميل التصنيفات. أعد المحاولة
        </button>
      ) : null}
      {categories === null && !failed ? <p className="cp-muted">جارٍ تحميل التصنيفات…</p> : null}

      {rows.map(({ parent, level, options }) => (
        <div
          key={parent ? String(parent.id) : 'main'}
          className="cp-chips"
          role="group"
          aria-label={parent ? `الأقسام الفرعية في ${parent.title}` : 'التصنيفات الرئيسية'}
        >
          {parent ? (
            <p className="cp-chips__title">داخل «{parent.title}» (اختياري)</p>
          ) : null}
          {options.map((category) => {
            const active = trail[level]?.id === category.id
            return (
              <button
                key={category.id}
                type="button"
                className="cp-chip"
                aria-pressed={active}
                disabled={locked}
                onClick={() => setValue(category.id)}
              >
                {active ? <Check size={16} strokeWidth={2.6} aria-hidden="true" /> : null}
                {category.title}
              </button>
            )
          })}
          {!parent && canCreate ? (
            <button type="button" className="cp-chip cp-chip--add" onClick={openDrawer}>
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              تصنيف جديد
            </button>
          ) : null}
        </div>
      ))}

      {showError && errorMessage ? (
        <FieldError message={errorMessage} path={path} showError />
      ) : null}
      <FieldDescription description={field.admin?.description} path={path} />
      {canCreate ? (
        <CategoryDrawer
          onSave={({ doc }) => {
            void reload()
            if (!selected && doc?.id) setValue(doc.id)
          }}
        />
      ) : null}
    </div>
  )
}
