import Link from 'next/link'

import { SocialLinks } from './SocialLinks'

type AnyDoc = Record<string, any>

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('//')
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//')
  return /^https:\/\//i.test(trimmed)
}

function FooterLink({ label, url, newTab }: { label: string; url: string; newTab?: unknown }) {
  const safeUrl = url.trim()
  if (!isSafeHref(safeUrl)) return null
  if (isExternalUrl(safeUrl)) {
    return (
      <a href={safeUrl} target="_blank" rel="noopener noreferrer" dir="auto">
        {label}
      </a>
    )
  }
  return (
    <Link href={safeUrl} {...(newTab === true ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      <span dir="auto">{label}</span>
    </Link>
  )
}

export function SiteFooter({
  siteName,
  siteDescription,
  footer,
}: {
  siteName: string
  siteDescription: string
  footer: AnyDoc | null
}) {
  const columns: AnyDoc[] = Array.isArray(footer?.columns) ? footer.columns : []
  const socialLinks = Array.isArray(footer?.socialLinks) ? footer.socialLinks : []
  const copyright =
    typeof footer?.copyright === 'string' && footer.copyright.trim()
      ? footer.copyright.trim()
      : `© ${new Date().getFullYear()} ${siteName}. جميع الحقوق محفوظة.`

  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-top">
          <div className="footer-brand-panel">
            <Link href="/" className="footer-brand" aria-label={`${siteName} - الصفحة الرئيسية`}>
              <span className="footer-brand-mark" aria-hidden="true" />
              <span dir="auto">{siteName}</span>
            </Link>
            {siteDescription ? (
              <p className="footer-description" dir="auto">
                {siteDescription}
              </p>
            ) : null}
            {socialLinks.length > 0 ? (
              <div className="footer-social">
                <span className="footer-social-label">تابعنا</span>
                <SocialLinks links={socialLinks} variant="footer" />
              </div>
            ) : null}
          </div>

          {columns.length > 0 ? (
            <div className="footer-columns">
              {columns.map((column, columnIndex) => {
                const title = typeof column?.title === 'string' ? column.title.trim() : ''
                const links: AnyDoc[] = Array.isArray(column?.links) ? column.links : []
                if (!title || links.length === 0) return null
                return (
                  <nav key={`${title}-${columnIndex}`} aria-label={title} className="footer-column">
                    <h2 className="footer-column-title">{title}</h2>
                    <ul className="footer-link-list">
                      {links.map((link, linkIndex) => {
                        const label = typeof link?.label === 'string' ? link.label.trim() : ''
                        const url = typeof link?.url === 'string' ? link.url : ''
                        if (!label || !url) return null
                        return (
                          <li key={`${url}-${linkIndex}`}>
                            <FooterLink label={label} url={url} newTab={link.newTab} />
                          </li>
                        )
                      })}
                    </ul>
                  </nav>
                )
              })}
            </div>
          ) : null}
        </div>

        <div className="footer-bottom">
          <p className="footer-copyright" dir="auto">
            {copyright}
          </p>
        </div>
      </div>
    </footer>
  )
}
