import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { relationDoc, type AnyDoc } from '@/lib/public'
import { articlePath } from '@/lib/urls'

/** Two related stories inside the text of a long article. */
export function SuggestedArticles({ articles }: { articles: AnyDoc[] }) {
  return (
    <aside className="article-suggest" aria-label="أخبار مقترحة">
      <p className="article-suggest-heading">أخبار مقترحة</p>
      <div className="article-suggest-list">
        {articles.map((article) => {
          const cover = relationDoc(article.coverImage)
          return (
            <Link key={String(article.id)} href={articlePath(article)} className="article-suggest-link">
              {cover ? (
                <span className="article-suggest-media" aria-hidden="true">
                  <MediaImage media={cover} preferredSize="small" sizes="130px" cover />
                </span>
              ) : null}
              <span className="article-suggest-title" dir="auto">
                {article.title}
              </span>
            </Link>
          )
        })}
      </div>
    </aside>
  )
}
