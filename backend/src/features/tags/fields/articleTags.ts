import type { Field } from 'payload'

/**
 * Article relationship to managed tags (docs/20 section 2.2). Registered into
 * `articles.fields` through the feature registry slot; schema stays even when
 * the `tags` flag is off. Dedupe/limit/existence checks happen in the article
 * hook so drafts and REST calls cannot bypass them.
 *
 * The custom admin field replaces Payload's relationship drawer with a direct
 * hashtag input: typing a new hashtag creates the tag through
 * `/api/hashtags` (owner request, simplified editor).
 */
export const articleTagsField: Field = {
  name: 'tags',
  type: 'relationship',
  relationTo: 'tags',
  hasMany: true,
  label: 'الوسوم (#)',
  admin: {
    description:
      'اختياري: اكتب الوسم واختره من الاقتراحات إن كان موجودًا، أو اضغط Enter لإضافته وإنشائه إن لم يوجد. يمكن إضافة 10 وسوم كحد أقصى.',
    components: {
      Field: {
        path: '@/features/tags/components/HashtagsField',
        exportName: 'HashtagsField',
      },
    },
  },
}
