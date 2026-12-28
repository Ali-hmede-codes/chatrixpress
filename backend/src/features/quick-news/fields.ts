import type { Field } from 'payload'

import {
  QUICK_NEWS_HEADLINE_MAX_LENGTH,
  QUICK_NEWS_URL_MAX_LENGTH,
} from './lib'
import { isSafeNavUrl } from '@/lib/validation'

/**
 * Shared fields for quick editorial headlines that do not need an article.
 * A headline is text, plus at most one image or video (ADR-0035).
 */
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
  },
  {
    name: 'breaking',
    type: 'checkbox',
    label: 'عاجل',
    defaultValue: true,
    admin: {
      description: 'أوقفه للخبر العادي: يظهر في الشريطين بدون كلمة «عاجل».',
    },
  },
  {
    name: 'image',
    type: 'upload',
    relationTo: 'media',
    label: 'صورة (اختياري)',
  },
  {
    name: 'video',
    type: 'upload',
    relationTo: 'videos' as never,
    label: 'فيديو (اختياري)',
  },
  {
    name: 'url',
    type: 'text',
    label: 'الرابط (اختياري)',
    maxLength: QUICK_NEWS_URL_MAX_LENGTH,
    admin: {
      description: 'مسار داخلي يبدأ بـ / أو رابط https://. رابط يوتيوب أو فيميو يظهر كفيديو.',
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
