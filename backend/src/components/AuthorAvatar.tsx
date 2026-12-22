import { MediaImage } from './MediaImage'

type AuthorAvatarLike = {
  name?: string | null
  avatar?: unknown
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
  if (words.length === 0) return 'ك'
  return words.map((word) => word.charAt(0)).join(' ')
}

/** Decorative author portrait with an initials fallback. */
export function AuthorAvatar({
  author,
  size = 'md',
}: {
  author: AuthorAvatarLike
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const name = typeof author.name === 'string' ? author.name.trim() : ''
  const sizes: Record<typeof size, string> = {
    sm: '40px',
    md: '56px',
    lg: '88px',
    xl: '128px',
  }
  return (
    <span
      className={`author-avatar author-avatar-${size}`}
      aria-hidden="true"
      title={name || undefined}
    >
      {author.avatar ? (
        <MediaImage
          media={author.avatar}
          preferredSize="thumbnail"
          sizes={sizes[size]}
          alt=""
          cover
        />
      ) : (
        <span className="author-avatar-initials">{initialsOf(name)}</span>
      )}
    </span>
  )
}
