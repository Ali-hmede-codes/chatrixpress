import Link from 'next/link'

import { relationDoc } from '@/lib/public'
import { tagPath } from '@/lib/urls'

type AnyDoc = Record<string, any>

/**
 * Article hashtag chips (docs/20 section 5.1): linked to `/tag/{slug}` only
 * when tagPages is enabled; otherwise plain non-linked chips. Hidden entirely
 * when the tags flag is off (caller checks the flag).
 */
export function TagChips({ tags, linkPages }: { tags: unknown; linkPages: boolean }) {
  const rawList = Array.isArray(tags) ? tags : tags ? [tags] : []
  const items: Array<{ id: string; title: string; slug: string }> = []
  const seen = new Set<string>()
  for (const entry of rawList) {
    const doc: AnyDoc | null = relationDoc(entry)
    if (!doc) continue
    const title = typeof doc.title === 'string' ? doc.title.trim() : ''
    const slug = typeof doc.slug === 'string' ? doc.slug.trim() : ''
    if (!title || !slug) continue
    const key = String(doc.id)
    if (seen.has(key)) continue
    seen.add(key)
    items.push({ id: key, title, slug })
  }
  if (items.length === 0) return null

  return (
    <ul className="flex flex-wrap items-center gap-2 list-none p-0 mt-6" aria-label="الوسوم">
      {items.map((tag) =>
        linkPages ? (
          <li key={tag.id}>
            <Link
              href={tagPath(tag.slug)}
              className="badge badge-outline no-underline py-1 px-3"
              aria-label={`وسم: ${tag.title}`}
            >
              <span aria-hidden="true">#</span>
              <span dir="auto">{tag.title}</span>
            </Link>
          </li>
        ) : (
          <li key={tag.id}>
            <span className="badge py-1 px-3">
              <span aria-hidden="true">#</span>
              <span dir="auto">{tag.title}</span>
            </span>
          </li>
        ),
      )}
    </ul>
  )
}
