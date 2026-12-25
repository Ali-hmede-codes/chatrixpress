import { SocialIcon } from '@/components/SocialIcon'
import { buildShareLinks } from '../lib/share'
import { CopyLinkButton } from './CopyLinkButton'

/**
 * Direct share links + copy-link button (docs/06 4.3, docs/22 4.4). No
 * third-party share scripts and no share counters.
 */
export function ShareLinks({
  url,
  title,
  placement = 'top',
}: {
  url: string
  title: string
  /** `end` is the labelled row after the story. */
  placement?: 'top' | 'end'
}) {
  const links = buildShareLinks(url, title)
  return (
    <div
      className={`share-bar share-bar-${placement}`}
      role="group"
      aria-label={placement === 'end' ? 'مشاركة المقال بعد القراءة' : 'مشاركة المقال'}
    >
      {placement === 'end' ? <span className="share-label">شارك المقال</span> : null}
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
