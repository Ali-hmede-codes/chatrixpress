import type { Field } from 'payload'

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
    maxLength: 220,
    admin: {
      placeholder: 'عاجل: ...',
    },
  },
  {
    name: 'url',
    type: 'text',
    label: 'الرابط (اختياري)',
    maxLength: 500,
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
