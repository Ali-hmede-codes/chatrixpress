import type { Block } from 'payload'

import { parseVideoUrl } from '@/lib/video'

/**
 * Inline video block for article/page rich text. Only the same allowlisted
 * YouTube/Vimeo/direct HTTPS sources as the article hero video are accepted;
 * the public renderer re-validates the URL before creating a player.
 */
export const videoEmbedBlock: Block = {
  slug: 'videoEmbed',
  interfaceName: 'VideoEmbedBlock',
  labels: {
    singular: 'فيديو مضمّن',
    plural: 'فيديوهات مضمّنة',
  },
  fields: [
    {
      name: 'video',
      type: 'upload',
      relationTo: 'videos',
      label: 'فيديو مرفوع (اختياري)',
      admin: {
        description:
          'اختر فيديو مرفوعًا من المكتبة أو ارفعه الآن (MP4/WebM/Ogg). يظهر المشغّل داخل النص في مكان البلوك.',
      },
    },
    {
      name: 'url',
      type: 'text',
      label: 'رابط الفيديو',
      maxLength: 500,
      admin: {
        placeholder: 'https://www.youtube.com/watch?v=…',
        description:
          'بديل عن الرفع: رابط HTTPS من YouTube أو Vimeo أو ملف MP4/WebM/Ogg مباشر.',
        condition: (_data, siblingData) =>
          !(siblingData as { video?: unknown } | undefined)?.video,
      },
      validate: (value: unknown, options: { siblingData?: unknown }) => {
        const hasUploaded = Boolean(
          (options.siblingData as { video?: unknown } | undefined)?.video,
        )
        if (hasUploaded) return true
        if (typeof value !== 'string' || !value.trim()) {
          return 'أضف رابط فيديو أو اختر فيديو مرفوعًا.'
        }
        return parseVideoUrl(value)
          ? true
          : 'رابط الفيديو غير مدعوم. استخدم YouTube أو Vimeo أو ملف MP4/WebM/Ogg عبر HTTPS.'
      },
    },
    {
      name: 'title',
      type: 'text',
      label: 'عنوان الفيديو',
      maxLength: 160,
      admin: {
        description: 'اختياري: يظهر كعنوان للمشغّل في صفحة المقال.',
      },
    },
    {
      name: 'caption',
      type: 'text',
      label: 'تعليق الفيديو',
      maxLength: 300,
      admin: {
        description: 'اختياري: يظهر أسفل المشغّل.',
      },
    },
  ],
}
