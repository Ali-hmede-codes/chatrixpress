import { SOCIAL_ICON_PATHS, type SocialPlatform } from '@/lib/social'

/** Inline brand icon; no external requests and no extra icon dependency. */
export function SocialIcon({
  platform,
  className,
}: {
  platform: SocialPlatform
  className?: string
}) {
  const path = SOCIAL_ICON_PATHS[platform]
  if (!path) return null
  return (
    <svg
      viewBox="0 0 24 24"
      className={className ? `social-icon ${className}` : 'social-icon'}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} />
    </svg>
  )
}
