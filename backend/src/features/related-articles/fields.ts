import type { Field } from 'payload'

/**
 * Legacy manual related-articles override. The owner asked for related
 * articles to be fully automatic (ADR-0010), so the field is hidden and no
 * longer writable through the API; existing values are kept in the database
 * but ignored by the public article page.
 */
export const relatedArticlesFields: Field[] = [
  {
    name: 'relatedArticles',
    type: 'relationship',
    relationTo: 'articles',
    hasMany: true,
    label: 'المقالات ذات الصلة (تلقائي)',
    access: {
      create: () => false,
      update: () => false,
    },
    hooks: {
      beforeDuplicate: [() => []],
    },
    admin: {
      hidden: true,
      description:
        'يُختار تلقائيًا من المقالات المنشورة المشابهة حسب التصنيف والوسوم؛ لا حاجة لاختيار يدوي.',
    },
  },
]
