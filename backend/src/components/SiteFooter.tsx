import Link from 'next/link'

import type { FooterColumn, FooterLink } from '@/lib/footer-nav'
import { SocialLinks } from './SocialLinks'

type AnyDoc = Record<string, any>

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }

function FooterAnchor({ link }: { link: FooterLink }) {
  const label = <span dir="auto">{link.label}</span>
  if (!link.url.startsWith('/')) {
    return (
      <a href={link.url} {...NEW_TAB}>
        {label}
      </a>
    )
  }
  return (
    <Link href={link.url} {...(link.newTab ? NEW_TAB : {})}>
      {label}
    </Link>
  )
}

/** Site footer on the primary brand color; columns come from `buildFooterColumns`. */
export function SiteFooter({
  siteName,
  siteDescription,
  footer,
  columns,
}: {
  siteName: string
  siteDescription: string
  footer: AnyDoc | null
  columns: FooterColumn[]
}) {
  const socialLinks = Array.isArray(footer?.socialLinks) ? footer.socialLinks : []
  const copyright =
    typeof footer?.copyright === 'string' && footer.copyright.trim()
      ? footer.copyright.trim()
      : `© ${new Date().getFullYear()} ${siteName}. جميع الحقوق محفوظة.`

  return (
    <footer className="site-footer">
      <div className="site-container footer-top">
        <div className="footer-brand-panel">
          <Link href="/" className="footer-brand" aria-label={`${siteName} - الصفحة الرئيسية`}>
            <span dir="auto">{siteName}</span>
          </Link>
          {siteDescription ? (
            <p className="footer-description" dir="auto">
              {siteDescription}
            </p>
          ) : null}
          {socialLinks.length > 0 ? (
            <div className="footer-social">
              <p className="footer-social-label">تابعنا على مواقع التواصل</p>
              <SocialLinks links={socialLinks} variant="footer" />
            </div>
          ) : null}
        </div>

        {columns.length > 0 ? (
          <div className="footer-columns">
            {columns.map((column) => (
              <nav
                key={column.key}
                aria-label={column.title}
                className={`footer-column${column.links.length > 6 ? ' footer-column-wide' : ''}`}
              >
                <h2 className="footer-column-title" dir="auto">
                  {column.title}
                </h2>
                <ul className="footer-link-list">
                  {column.links.map((link, index) => (
                    <li key={`${link.url}-${index}`}>
                      <FooterAnchor link={link} />
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        ) : null}
      </div>

      <div className="footer-bottom">
        <div className="site-container">
          <p className="footer-copyright">{copyright}</p>
        </div>
      </div>
    </footer>
  )
}
