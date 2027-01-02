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
import { relationIdOf, useCategories } from './useCategories'

/**
 * The homepage's category sections: Payload's list, with the categories that
 * are not on the page as buttons to add with one tap.
 */
export const HomepageSectionsField: ArrayFieldClientComponent = (props) => {
  const { path, schemaPath, readOnly } = props
  const { addFieldRow } = useForm()
  const { categories } = useCategories()
  // One string, so typing elsewhere in the form does not redraw the list.
  const usedKey = useFormFields(([fields]) =>
    (fields?.[path]?.rows ?? [])
      .map((_, index) => relationIdOf(fields?.[`${path}.${index}.category`]?.value) ?? '')
      .join(','),
  )
  const count = useFormFields(([fields]) => fields?.[path]?.rows?.length ?? 0)

  const used = new Set(usedKey.split(','))
  const available = (categories ?? []).filter((category) => !used.has(String(category.id)))
  const full = count >= MAX_HOMEPAGE_SECTIONS

  const add = (categoryId: number | string) => {
    const field = (value: unknown) => ({ value, initialValue: value, valid: true })
    addFieldRow({
      path,
      schemaPath: schemaPath ?? path,
      subFieldState: {
        category: field(categoryId),
        visible: field(true),
        layout: field('cards'),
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
            <div className="cp-chips">
              {available.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="cp-chip cp-chip--add"
                  onClick={() => add(category.id)}
                >
                  <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                  {category.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** One section's row: its design, its name, and buttons to hide or move it. */
export function HomepageSectionRowLabel() {
  const { data, path, rowNumber = 0 } = useRowLabel<{ category?: unknown; layout?: unknown }>()
  const { moveFieldRow } = useForm()
  const { categories } = useCategories()
  const { value: visible, setValue: setVisible } = useField<boolean>({ path: `${path}.visible` })
  const listPath = path.replace(/\.\d+$/, '')
  const count = useFormFields(([fields]) => fields?.[listPath]?.rows?.length ?? 0)

  const layout = normalizeHomepageSectionLayout(data?.layout)
  const categoryId = relationIdOf(data?.category)
  const title =
    categories?.find((category) => String(category.id) === categoryId)?.title ||
    (categoryId ? 'قسم' : 'قسم جديد')
  const shown = visible !== false
  const move = (to: number) =>
    moveFieldRow({ path: listPath, moveFromIndex: rowNumber, moveToIndex: to })

  return (
    <span className="cp-section-row" data-hidden={!shown}>
      <LayoutSketch kind="sectionLayout" value={layout} />
      <span className="cp-section-row__copy">
        <strong>{title}</strong>
        <small>{shown ? HOMEPAGE_SECTION_LAYOUTS[layout].labelAr : 'مخفي عن القرّاء'}</small>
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
