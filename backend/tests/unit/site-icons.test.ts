import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import {
  faviconValidationError,
  isSiteIconFile,
  resolveManifestIcons,
  resolveSiteIcons,
  SITE_ICON_PATHS,
  siteIconRewrites,
  siteIcons,
  siteManifestIcons,
} from '../../src/lib/site-icons'
import { renderIcon } from '../../src/lib/site-icons.server'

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
    id: 7,
    filesize: 1234,
    url: '/api/media/file/custom-favicon.png',
    mimeType: 'image/png',
    width: 512,
    height: 512,
  }

  it('points metadata and the install manifest at sized, versioned icons', () => {
    expect(resolveSiteIcons(uploadedPng)).toEqual({
      icon: [
        { url: '/favicon.ico?v=7-1234', sizes: '16x16 32x32 48x48' },
        { url: '/favicon-48x48.png?v=7-1234', type: 'image/png', sizes: '48x48' },
        { url: '/icon-192x192.png?v=7-1234', type: 'image/png', sizes: '192x192' },
      ],
      apple: [{ url: '/apple-touch-icon.png?v=7-1234', type: 'image/png', sizes: '180x180' }],
    })
    expect(resolveManifestIcons(uploadedPng)).toEqual([
      { src: '/icon-192x192.png?v=7-1234', type: 'image/png', sizes: '192x192', purpose: 'any' },
      { src: '/icon-512x512.png?v=7-1234', type: 'image/png', sizes: '512x512', purpose: 'any' },
    ])
  })

  it('changes the icon address when another image is chosen or replaced', () => {
    const first = JSON.stringify(resolveSiteIcons(uploadedPng))
    expect(JSON.stringify(resolveSiteIcons({ ...uploadedPng, id: 8 }))).not.toBe(first)
    expect(JSON.stringify(resolveSiteIcons({ ...uploadedPng, filesize: 99 }))).not.toBe(first)
    expect(JSON.stringify(resolveSiteIcons({ ...uploadedPng, alt: 'new' }))).toBe(first)
  })

  it('sends every fixed icon path, including /favicon.ico, to the icon route', () => {
    expect(siteIconRewrites).toContainEqual({
      source: '/favicon.ico',
      destination: '/site-icon/favicon.ico',
    })
    expect(siteIconRewrites).toHaveLength(Object.keys(SITE_ICON_PATHS).length)
    expect(isSiteIconFile('favicon.ico')).toBe(true)
    expect(isSiteIconFile('../.env')).toBe(false)
  })

  it('renders the upload into a valid .ico and square PNGs', async () => {
    const source = await sharp({
      create: { width: 600, height: 600, channels: 4, background: '#0055ff' },
    })
      .png()
      .toBuffer()

    const ico = (await renderIcon(source, 'favicon.ico'))!
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3])
    for (const [index, size] of [16, 32, 48].entries()) {
      const entry = 6 + index * 16
      expect(ico.readUInt8(entry)).toBe(size)
      const start = ico.readUInt32LE(entry + 12)
      const frame = ico.subarray(start, start + ico.readUInt32LE(entry + 8))
      const { data, info } = await sharp(frame).raw().toBuffer({ resolveWithObject: true })
      expect([info.width, info.height]).toEqual([size, size])
      expect([data[0], data[1], data[2]]).toEqual([0, 85, 255])
    }

    for (const [file, size] of [['apple-touch-icon.png', 180], ['icon-512x512.png', 512]] as const) {
      const meta = await sharp((await renderIcon(source, file))!).metadata()
      expect([meta.format, meta.width, meta.height]).toEqual(['png', size, size])
    }
    expect(await renderIcon(source, 'favicon.svg')).toBeNull()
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
