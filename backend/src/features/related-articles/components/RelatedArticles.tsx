import { ArticleCard } from '@/components/ArticleCard'
import { SectionHeader } from '@/components/SectionHeader'
import type { CategoryNode } from '@/lib/categories'

import type { AnyDoc } from '@/lib/public'

/** Related articles section gated by the relatedArticles flag (caller checks it). */
export function RelatedArticles({
  articles,
  allCategories = [],
  timeZone,
}: {
  articles: AnyDoc[]
  allCategories?: CategoryNode[]
  timeZone?: string
}) {
  const list = articles.filter((article) => article && article.id && article.title).slice(0, 3)
  if (list.length === 0) return null
  return (
    <section className="section-block article-related" aria-labelledby="related-articles-heading">
      <SectionHeader id="related-articles-heading" title="مقالات ذات صلة" />
      <div
        className={`card-grid article-grid article-grid-count-${Math.min(4, list.length)}`}
      >
        {list.map((article) => (
          <ArticleCard
            key={String(article.id)}
            article={article}
            variant="grid"
            allCategories={allCategories}
            timeZone={timeZone}
            sizes="(max-width: 640px) 112px, (max-width: 1120px) 240px, 380px"
          />
        ))}
      </div>
    </section>
  )
}
