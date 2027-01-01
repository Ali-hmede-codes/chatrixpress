import Link from 'next/link'

import type { PublicAuthor } from '@/lib/authors'
import { formatArticleCount } from '@/lib/format'
import { AuthorAvatar } from './AuthorAvatar'
import { ArrowLeftIcon } from './icons'

/**
 * Reusable public author card used on the homepage, the /authors directory,
 * and the end of an article. Only public profile fields are rendered.
 */
export function AuthorCard({
  author,
  variant = 'grid',
  headingLevel = 'h3',
}: {
  author: PublicAuthor
  variant?: 'grid' | 'article'
  headingLevel?: 'h2' | 'h3'
}) {
  const Heading = headingLevel
  return (
    <article className={`author-card author-card-${variant}`}>
      <Link
        href={author.href}
        className="author-card-avatar"
        tabIndex={-1}
        aria-hidden="true"
      >
        <AuthorAvatar author={author} size={variant === 'article' ? 'md' : 'lg'} />
      </Link>
      <div className="author-card-body">
        <Heading className="author-card-name">
          <Link href={author.href} dir="auto">
            {author.name}
          </Link>
        </Heading>
        {author.jobTitle ? (
          <p className="author-card-role" dir="auto">
            {author.jobTitle}
          </p>
        ) : null}
        {author.bio ? (
          <p className="author-card-bio" dir="auto">
            {author.bio}
          </p>
        ) : null}
        <div className="author-card-footer">
          <span className="author-card-count">{formatArticleCount(author.publishedCount)}</span>
          <Link
            href={author.href}
            className="author-card-link"
            aria-label={`صفحة الكاتب ${author.name}`}
          >
            <span>صفحة الكاتب</span>
            <ArrowLeftIcon className="author-card-arrow" />
          </Link>
        </div>
      </div>
    </article>
  )
}
