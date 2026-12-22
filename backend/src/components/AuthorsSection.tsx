import type { PublicAuthor } from '@/lib/authors'
import { AUTHORS_INDEX_PATH } from '@/lib/urls'
import { AuthorCard } from './AuthorCard'
import { SectionHeader } from './SectionHeader'

/** Homepage editorial authors block; links into the public author pages. */
export function AuthorsSection({ authors }: { authors: PublicAuthor[] }) {
  if (authors.length === 0) return null
  return (
    <section className="section-block home-authors" aria-labelledby="home-authors-heading">
      <SectionHeader
        id="home-authors-heading"
        title="كتّاب المنصة"
        titleHref={AUTHORS_INDEX_PATH}
        href={AUTHORS_INDEX_PATH}
        subtitle="تعرّف على فريق التحرير وأعماله"
      />
      <div className="authors-grid">
        {authors.map((author) => (
          <AuthorCard key={String(author.id)} author={author} />
        ))}
      </div>
    </section>
  )
}
