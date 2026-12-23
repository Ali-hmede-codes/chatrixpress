import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import {
  faviconValidationError,
  resolveManifestIcons,
  resolveSiteIcons,
  SITE_ICON_PATHS,
  siteIcons,
  siteManifestIcons,
} from '../../src/lib/site-icons'

const testDir = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(testDir, '../../public')

describe('site icons and install manifest assets', () => {
  it('ships every icon referenced by metadata', () => {
    for (const iconPath of Object.values(SITE_ICON_PATHS)) {
      const file = path.join(publicDir, iconPath.replace(/^\//, ''))
      expect(fs.existsSync(file), `${iconPath} should exist in public/`).toBe(true)
      expect(fs.statSync(file).size).toBeGreaterThan(0)
    }
  })

  it('exposes browser, search-engine, and Apple icon sizes on every surface', () => {
    const iconUrls = (siteIcons.icon ?? []).map((icon) =>
      typeof icon === 'string' ? icon : icon.url.toString(),
    )
    expect(iconUrls).toEqual(expect.arrayContaining([
      SITE_ICON_PATHS.ico,
      SITE_ICON_PATHS.svg,
      SITE_ICON_PATHS.png48,
      SITE_ICON_PATHS.png192,
    ]))
    expect(siteIcons.apple).toEqual([
      expect.objectContaining({ url: SITE_ICON_PATHS.apple, sizes: '180x180' }),
    ])
  })

  it('keeps the PNG assets square and at their declared sizes', () => {
    const pngPaths: Array<[string, number]> = [
      [SITE_ICON_PATHS.png16, 16],
      [SITE_ICON_PATHS.png32, 32],
      [SITE_ICON_PATHS.png48, 48],
      [SITE_ICON_PATHS.png192, 192],
      [SITE_ICON_PATHS.png512, 512],
      [SITE_ICON_PATHS.apple, 180],
    ]
    for (const [iconPath, expected] of pngPaths) {
      const png = fs.readFileSync(path.join(publicDir, iconPath.replace(/^\//, '')))
      expect(png.toString('ascii', 1, 4)).toBe('PNG')
      expect(png.readUInt32BE(16)).toBe(expected)
      expect(png.readUInt32BE(20)).toBe(expected)
    }
  })
})

describe('admin-selected favicon', () => {
  const uploadedPng = {
    url: '/api/media/file/custom-favicon.png',
    mimeType: 'image/png',
    width: 512,
    height: 512,
  }

  it('uses an uploaded PNG for metadata and the install manifest', () => {
    expect(resolveSiteIcons(uploadedPng)).toEqual({
      icon: [
        {
          url: uploadedPng.url,
          type: 'image/png',
          sizes: '512x512',
        },
      ],
      apple: [
        {
          url: uploadedPng.url,
          type: 'image/png',
          sizes: '512x512',
        },
      ],
    })
    expect(resolveManifestIcons(uploadedPng)).toEqual([
      {
        src: uploadedPng.url,
        type: 'image/png',
        sizes: '512x512',
        purpose: 'any',
      },
    ])
  })

  it('falls back to the shipped brand icons when no uploaded icon is selected', () => {
    expect(resolveSiteIcons(null)).toBe(siteIcons)
    expect(resolveSiteIcons({ url: '' })).toBe(siteIcons)
    expect(resolveManifestIcons(undefined)).toBe(siteManifestIcons)
  })

  it('only accepts square PNG uploads at least 192 px wide', () => {
    expect(faviconValidationError(uploadedPng)).toBeNull()
    expect(faviconValidationError(null)).toBeTruthy()
    expect(faviconValidationError({ ...uploadedPng, mimeType: 'image/jpeg' })).toContain('PNG')
    expect(faviconValidationError({ ...uploadedPng, height: 256 })).toContain('مربعة')
    expect(faviconValidationError({ ...uploadedPng, width: 128, height: 128 })).toContain('192')
  })
})
