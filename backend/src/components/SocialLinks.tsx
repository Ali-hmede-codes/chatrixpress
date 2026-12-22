import { isSocialPlatform, socialLabel, type SocialPlatform } from '@/lib/social'
import { SocialIcon } from './SocialIcon'

type SocialLinkLike = {
  platform?: unknown
  url?: unknown
}

/**
 * Social links come from the admin-managed footer global. They are rendered as
 * accessible platform icons; unknown platforms/malformed URLs are ignored.
 */
export function SocialLinks({
  links,
  variant = 'footer',
}: {
  links: unknown
  variant?: 'header' | 'footer'
}) {
  if (!Array.isArray(links)) return null
  const items: Array<{ platform: SocialPlatform; url: string }> = []
  for (const entry of links) {
    if (!entry || typeof entry !== 'object') continue
    const candidate = entry as SocialLinkLike
    if (!isSocialPlatform(candidate.platform)) continue
    if (typeof candidate.url !== 'string' || !/^https:\/\//i.test(candidate.url.trim())) continue
    items.push({ platform: candidate.platform, url: candidate.url.trim() })
  }
  if (items.length === 0) return null

  return (
    <ul
      className={`social-links social-links-${variant}`}
      aria-label="حساباتنا على مواقع التواصل الاجتماعي"
    >
      {items.map((item, index) => (
        <li key={`${String(item.platform)}-${index}`}>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="social-link"
            aria-label={`${socialLabel(item.platform)} (يفتح في تبويب جديد)`}
            title={socialLabel(item.platform)}
          >
            <SocialIcon platform={item.platform} />
          </a>
        </li>
      ))}
    </ul>
  )
}
