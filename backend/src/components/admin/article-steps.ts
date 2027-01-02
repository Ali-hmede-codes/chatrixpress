import { lexicalToPlainText } from '../../lib/lexical'

/**
 * The article form as steps (ADR-0041). Each step is one tab of the form's
 * `tabs` field, in this order; the SEO plugin adds its own tab after them.
 */
export const ARTICLE_STEPS = ['الكتابة', 'الصورة', 'التصنيف', 'النشر'] as const

const STEP_WRITE = 0
const STEP_MEDIA = 1
const STEP_CATEGORY = 2
export const STEP_PUBLISH = 3

/** Form-state path of the article's `tabs` field: the first field of the form. */
export const ARTICLE_TABS_PATH = '_index-0'

export type ArticleCheck = {
  key: 'title' | 'content' | 'coverImage' | 'category'
  label: string
  /** What to do when it is missing. */
  missing: string
  step: number
  done: boolean
}

/** What `validateArticlePublish` asks for, so the editor can show it before publishing. */
export function articleChecks(values: {
  title?: unknown
  content?: unknown
  coverImage?: unknown
  category?: unknown
}): ArticleCheck[] {
  return [
    {
      key: 'title',
      label: 'العنوان',
      missing: 'اكتب عنوان المقال',
      step: STEP_WRITE,
      done: typeof values.title === 'string' && values.title.trim() !== '',
    },
    {
      key: 'content',
      label: 'نص المقال',
      missing: 'اكتب نص المقال',
      step: STEP_WRITE,
      done: lexicalToPlainText(values.content).trim() !== '',
    },
    {
      key: 'coverImage',
      label: 'صورة الغلاف',
      missing: 'أضف صورة للمقال',
      step: STEP_MEDIA,
      done: Boolean(values.coverImage),
    },
    {
      key: 'category',
      label: 'التصنيف',
      missing: 'اختر تصنيف المقال',
      step: STEP_CATEGORY,
      done: Boolean(values.category),
    },
  ]
}
