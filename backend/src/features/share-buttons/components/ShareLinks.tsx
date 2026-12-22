import { SocialIcon } from '@/components/SocialIcon'
import { buildShareLinks } from '../lib/share'
import { CopyLinkButton } from './CopyLinkButton'

/**
 * Direct share links + copy-link button (docs/06 4.3, docs/22 4.4). No
 * third-party share scripts and no share counters.
 */
export function ShareLinks({ url, title }: { url: string; title: string }) {
  const links = buildShareLinks(url, title)
  return (
    <div className="share-bar" role="group" aria-label="مشاركة المقال">
      <span className="share-label">شارك المقال</span>
      <div className="share-actions">
        {links.map((link) => (
          <a
            key={link.platform}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="share-icon-btn"
            aria-label={link.label}
            title={link.label}
          >
            <SocialIcon platform={link.platform} />
          </a>
        ))}
        <CopyLinkButton url={url} />
      </div>
    </div>
  )
}
