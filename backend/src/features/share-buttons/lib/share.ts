export type SharePlatform = 'x' | 'facebook' | 'telegram' | 'whatsapp'

export type ShareLink = {
  platform: SharePlatform
  label: string
  href: string
}

/**
 * Direct share links using the canonical article URL (docs/22 section 4.4).
 * No third-party SDK/script, no share counts. The copy-link button is a small
 * client component that uses `canonicalUrl` directly.
 */
export function buildShareLinks(canonicalUrl: string, title: string): ShareLink[] {
  const url = encodeURIComponent(canonicalUrl)
  const text = encodeURIComponent(title)
  return [
    {
      platform: 'x',
      label: 'مشاركة على X',
      href: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
    },
    {
      platform: 'facebook',
      label: 'مشاركة على فيسبوك',
      href: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    },
    {
      platform: 'telegram',
      label: 'مشاركة على تيليجرام',
      href: `https://t.me/share/url?url=${url}&text=${text}`,
    },
    {
      platform: 'whatsapp',
      label: 'مشاركة على واتساب',
      href: `https://wa.me/?text=${text}%20${url}`,
    },
  ]
}
