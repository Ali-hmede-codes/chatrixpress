'use client'

import { ArrayField, useField, useForm, useFormFields, useRowLabel } from '@payloadcms/ui'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus } from 'lucide-react'
import type { ArrayFieldClientComponent } from 'payload'

import {
  HOMEPAGE_SECTION_LAYOUTS,
  normalizeHomepageSectionLayout,
} from '@/features/homepage-sections/layouts'
import { MAX_HOMEPAGE_SECTIONS } from '@/features/homepage-sections/limits'
import { LayoutSketch } from './LayoutSketch'
import { relationIdOf, useCategories, type AdminCategory } from './useCategories'

function AddChips({
  categories,
  onAdd,
}: {
  categories: AdminCategory[]
  onAdd: (id: AdminCategory['id']) => void
}) {
  return (
    <div className="cp-chips">
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          className="cp-chip cp-chip--add"
          onClick={() => onAdd(category.id)}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          {category.title}
        </button>
      ))}
    </div>
  )
}

/**
 * The homepage's category sections: Payload's list, with the categories that
 * are not on the page as buttons to add with one tap.
 */
export const HomepageSectionsField: ArrayFieldClientComponent = (props) => {
  const { path, schemaPath, readOnly } = props
  const { addFieldRow } = useForm()
  const { categories } = useCategories()
  // One string, so typing elsewhere in the form does not redraw the list. A
  // category can have a news section and an opinion section at the same time.
  const usedKey = useFormFields(([fields]) =>
    (fields?.[path]?.rows ?? [])
      .map((_, index) => {
        const row = `${path}.${index}`
        const kind = fields?.[`${row}.layout`]?.value === 'opinion' ? 'opinion' : 'news'
        return `${kind}:${relationIdOf(fields?.[`${row}.category`]?.value) ?? ''}`
      })
      .join(','),
  )
  const count = useFormFields(([fields]) => fields?.[path]?.rows?.length ?? 0)

  const used = new Set(usedKey.split(','))
  const without = (kind: 'news' | 'opinion') =>
    (categories ?? []).filter((category) => !used.has(`${kind}:${category.id}`))
  const available = without('news')
  const availableForOpinion = without('opinion')
  const full = count >= MAX_HOMEPAGE_SECTIONS

  const add = (categoryId: number | string, opinion = false) => {
    const field = (value: unknown) => ({ value, initialValue: value, valid: true })
    addFieldRow({
      path,
      schemaPath: schemaPath ?? path,
      subFieldState: {
        category: field(categoryId),
        visible: field(true),
        layout: field(opinion ? 'opinion' : 'cards'),
        ...(opinion ? { title: field('مقالات رأي') } : {}),
        limit: field(4),
        showSubcategories: field(true),
      },
    })
  }

  return (
    <div className="cp-sections">
      <ArrayField {...props} />
      {readOnly ? null : (
        <div className="cp-sections__add">
          <h3>أضف قسمًا</h3>
          {full ? (
            <p className="cp-muted">
              وصلت إلى {MAX_HOMEPAGE_SECTIONS} أقسام، وهو الحد الأقصى. احذف قسمًا لتضيف غيره.
            </p>
          ) : available.length === 0 ? (
            <p className="cp-muted">
              {categories ? 'كل التصنيفات موجودة في الصفحة.' : 'جارٍ تحميل التصنيفات…'}
            </p>
          ) : (
            <AddChips categories={available} onAdd={(id) => add(id)} />
          )}
          {full || availableForOpinion.length === 0 ? null : (
            <>
              <h3>أضف قسم مقالات رأي</h3>
              <p className="cp-muted">
                مقال كبير مع كاتبه، ثم 3 مقالات بصور كتّابها. اختر أي تصنيف، حتى لو كان له قسم.
              </p>
              <AddChips categories={availableForOpinion} onAdd={(id) => add(id, true)} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** One section's row: its design, its name, and buttons to hide or move it. */
export function HomepageSectionRowLabel() {
  const { data, path, rowNumber = 0 } = useRowLabel<{
    category?: unknown
    layout?: unknown
    title?: unknown
  }>()
  const { moveFieldRow } = useForm()
  const { categories } = useCategories()
  const { value: visible, setValue: setVisible } = useField<boolean>({ path: `${path}.visible` })
  const listPath = path.replace(/\.\d+$/, '')
  const count = useFormFields(([fields]) => fields?.[listPath]?.rows?.length ?? 0)

  const layout = normalizeHomepageSectionLayout(data?.layout)
  const categoryId = relationIdOf(data?.category)
  const categoryTitle =
    categories?.find((category) => String(category.id) === categoryId)?.title ||
    (categoryId ? 'قسم' : 'قسم جديد')
  const ownTitle = typeof data?.title === 'string' ? data.title.trim() : ''
  const title = ownTitle || categoryTitle
  const design = HOMEPAGE_SECTION_LAYOUTS[layout].labelAr
  const shown = visible !== false
  const move = (to: number) =>
    moveFieldRow({ path: listPath, moveFromIndex: rowNumber, moveToIndex: to })

  return (
    <span className="cp-section-row" data-hidden={!shown}>
      <LayoutSketch kind="sectionLayout" value={layout} />
      <span className="cp-section-row__copy">
        <strong>{title}</strong>
        <small>{!shown ? 'مخفي عن القرّاء' : ownTitle ? `${categoryTitle} · ${design}` : design}</small>
      </span>
      <span className="cp-section-row__actions">
        <button
          type="button"
          aria-label={`نقل «${title}» إلى أعلى`}
          disabled={rowNumber === 0}
          onClick={() => move(rowNumber - 1)}
        >
          <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`نقل «${title}» إلى أسفل`}
          disabled={rowNumber >= count - 1}
          onClick={() => move(rowNumber + 1)}
        >
          <ArrowDown size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={shown ? `إخفاء «${title}»` : `إظهار «${title}»`}
          aria-pressed={!shown}
          onClick={() => setVisible(!shown)}
        >
          {shown ? (
            <Eye size={18} strokeWidth={2} aria-hidden="true" />
          ) : (
            <EyeOff size={18} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </span>
    </span>
  )
}
