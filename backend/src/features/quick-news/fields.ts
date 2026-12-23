import type { Field } from 'payload'

import {
  QUICK_NEWS_HEADLINE_MAX_LENGTH,
  QUICK_NEWS_URL_MAX_LENGTH,
} from './lib'
import { isSafeNavUrl } from '@/lib/validation'

/** Shared fields for quick editorial headlines that do not need an article. */
export const quickNewsFields: Field[] = [
  {
    name: 'addedAt',
    type: 'date',
    label: 'وقت الإضافة',
    defaultValue: () => new Date().toISOString(),
    admin: {
      readOnly: true,
      description: 'يُضبط تلقائيًا. يختفي الخبر بعد 24 ساعة.',
    },
  },
  {
    name: 'headline',
    type: 'text',
    required: true,
    label: 'نص الخبر',
    maxLength: QUICK_NEWS_HEADLINE_MAX_LENGTH,
    admin: {
      placeholder: 'عاجل: ...',
    },
  },
  {
    name: 'url',
    type: 'text',
    label: 'الرابط (اختياري)',
    maxLength: QUICK_NEWS_URL_MAX_LENGTH,
    admin: {
      description: 'مسار داخلي يبدأ بـ / أو رابط https://. اتركه فارغًا لعرض النص فقط.',
    },
    validate: (value: unknown) => {
      if (typeof value !== 'string' || !value.trim()) return true
      return (
        isSafeNavUrl(value) ||
        'الرابط يجب أن يكون مسارًا داخليًا يبدأ بـ / أو رابط https:// آمنًا.'
      )
    },
  },
]
