import { describe, expect, it } from 'vitest'

import { localizeAdminMetadata } from '../../src/lib/admin-metadata-pure'

describe('admin metadata site name', () => {
  it('replaces the fallback brand in string titles and Open Graph titles', () => {
    const metadata = localizeAdminMetadata(
      {
        title: 'لوحة التحكم - ChatrixPress',
        openGraph: { title: 'لوحة التحكم - ChatrixPress', siteName: 'Payload App' },
      },
      'أثر LINE',
    )
    expect(metadata.title).toBe('لوحة التحكم - أثر LINE')
    expect(metadata.openGraph?.title).toBe('لوحة التحكم - أثر LINE')
    expect(metadata.openGraph?.siteName).toBe('أثر LINE')
  })

  it('handles template titles and falls back when the site name is empty', () => {
    const metadata = localizeAdminMetadata(
      {
        title: {
          default: 'الرئيسية - ChatrixPress',
          template: '%s - ChatrixPress',
        },
      },
      '   ',
    )
    expect(metadata.title).toEqual({
      default: 'الرئيسية - ChatrixPress',
      template: '%s - ChatrixPress',
    })

    const custom = localizeAdminMetadata(
      { title: { absolute: 'مقال - ChatrixPress' } },
      'منصة أخرى',
    )
    expect(custom.title).toEqual({ absolute: 'مقال - منصة أخرى' })
  })
})
