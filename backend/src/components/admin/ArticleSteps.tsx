'use client'

import {
  useDocumentInfo,
  useFormFields,
  useFormModified,
  useFormProcessing,
  useTabsField,
} from '@payloadcms/ui'
import { Check, ChevronLeft, ChevronRight, CircleAlert, Save, Send } from 'lucide-react'
import { useEffect, useRef, type RefObject } from 'react'

import { ARTICLE_STEPS, ARTICLE_TABS_PATH, articleChecks, STEP_PUBLISH } from './article-steps'

const RETURN_KEY = 'cp-article-step'
const RETURN_MAX_AGE_MS = 20_000

type RememberedStep = { step: number; at: number; id?: string }

/** The first save of a new article opens its own page; remember the step until then. */
function rememberStep(remembered: RememberedStep) {
  try {
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify(remembered))
  } catch {
    // Without storage the article simply opens on its first step.
  }
}

/** Kept after reading, because the new page can mount more than once while it loads. */
function rememberedStepFor(id: string): number {
  try {
    const saved = JSON.parse(
      window.sessionStorage.getItem(RETURN_KEY) || 'null',
    ) as RememberedStep | null
    if (!saved || Date.now() - saved.at > RETURN_MAX_AGE_MS) return 0
    if (saved.id && saved.id !== id) return 0
    rememberStep({ ...saved, id })
    return saved.step
  } catch {
    return 0
  }
}

function useSteps(inside: RefObject<HTMLElement | null>) {
  const { activeTab, setActiveTab } = useTabsField({ path: ARTICLE_TABS_PATH })
  return {
    step: typeof activeTab === 'number' ? activeTab : 0,
    goTo: (next: number) => {
      setActiveTab(next, { saveToPreferences: false })
      inside.current
        ?.closest('form')
        ?.querySelector('.tabs-field')
        ?.scrollIntoView({ block: 'start' })
    },
    setActiveTab,
  }
}

/** «السابق» and «التالي» under the article form; pinned to the bottom on phones. */
export function ArticleStepBar() {
  const bar = useRef<HTMLDivElement>(null)
  const { step, goTo, setActiveTab } = useSteps(bar)
  const { id } = useDocumentInfo()
  const saving = useFormProcessing()
  const opened = useRef(false)

  // An article opens on its text, except right after the first save. The timer
  // lets the form load its own state first, which would undo the change.
  useEffect(() => {
    if (opened.current) return
    const timer = window.setTimeout(() => {
      opened.current = true
      setActiveTab(id ? rememberedStepFor(String(id)) : 0, { saveToPreferences: false })
    })
    return () => window.clearTimeout(timer)
  }, [id, setActiveTab])

  useEffect(() => {
    if (saving && !id) rememberStep({ step, at: Date.now() })
  }, [saving, id, step])

  const next = ARTICLE_STEPS[step + 1]
  return (
    <div className="cp-stepbar" ref={bar}>
      {step > 0 ? (
        <button type="button" className="cp-button" onClick={() => goTo(Math.min(step - 1, STEP_PUBLISH))}>
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
          السابق
        </button>
      ) : null}
      {next ? (
        <button
          type="button"
          className="cp-button cp-button--primary"
          onClick={() => goTo(step + 1)}
        >
          التالي: {next}
          <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}

/** Last step: what is ready, what is missing, and the publish button. */
export function ArticleReview() {
  const panel = useRef<HTMLDivElement>(null)
  const { goTo } = useSteps(panel)
  const title = useFormFields(([fields]) => fields?.title?.value)
  const content = useFormFields(([fields]) => fields?.content?.value)
  const coverImage = useFormFields(([fields]) => fields?.coverImage?.value)
  const category = useFormFields(([fields]) => fields?.category?.value)
  const { hasPublishPermission, hasPublishedDoc, id, unpublishedVersionCount } = useDocumentInfo()
  const modified = useFormModified()
  const saving = useFormProcessing()

  const checks = articleChecks({ title, content, coverImage, category })
  const missing = checks.filter((check) => !check.done)
  // Payload calls a new article published when the user cannot read versions.
  const published = Boolean(id) && Boolean(hasPublishedDoc)
  const upToDate = published && !modified && !(unpublishedVersionCount > 0)

  // The buttons in the top bar own saving, so permissions, shortcuts and
  // messages stay in one place.
  const press = (buttonId: string) =>
    panel.current?.closest('form')?.querySelector<HTMLButtonElement>(`#${buttonId}`)?.click()

  const heading = upToDate
    ? 'المقال منشور'
    : missing.length === 0
      ? 'المقال جاهز'
      : missing.length === 1
        ? 'بقي شيء واحد قبل النشر'
        : 'أكمل هذه الأشياء قبل النشر'

  return (
    <div className="cp-review" data-ready={missing.length === 0} ref={panel}>
      <h3>{heading}</h3>
      <ul className="cp-review__list">
        {checks.map((check) => (
          <li key={check.key}>
            <button
              type="button"
              className="cp-review__item"
              data-done={check.done}
              onClick={() => goTo(check.step)}
            >
              <span className="cp-review__mark" aria-hidden="true">
                {check.done ? (
                  <Check size={16} strokeWidth={2.8} />
                ) : (
                  <CircleAlert size={18} strokeWidth={2} />
                )}
              </span>
              <span>{check.done ? check.label : check.missing}</span>
              <span className="cp-review__go">{check.done ? 'تعديل' : 'أكمله الآن'}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="cp-review__actions">
        {hasPublishPermission ? (
          <button
            type="button"
            className="cp-button cp-button--primary"
            disabled={saving || upToDate || missing.length > 0}
            onClick={() => press('action-save')}
          >
            <Send size={18} strokeWidth={2} aria-hidden="true" />
            {published ? 'نشر التعديلات' : 'نشر المقال الآن'}
          </button>
        ) : null}
        <button
          type="button"
          className={`cp-button${hasPublishPermission ? '' : ' cp-button--primary'}`}
          disabled={saving || (Boolean(id) && !modified)}
          onClick={() => press('action-save-draft')}
        >
          <Save size={18} strokeWidth={2} aria-hidden="true" />
          {hasPublishPermission ? 'حفظ كمسودة' : 'حفظ وإرسال للمراجعة'}
        </button>
      </div>
    </div>
  )
}
