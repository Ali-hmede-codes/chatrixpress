/**
 * Bytes behind the fixed icon addresses (`/favicon.ico`, `/icon-192x192.png`…).
 * Browsers and Google ask for these paths directly, so they must follow the
 * icon chosen in Site Settings. Server-only.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import { resolveMediaStaticDir } from './media'

const ICO_SIZES = [16, 32, 48]

/** Square PNG sizes that can be made from an upload, by file name. */
const PNG_SIZES: Record<string, number> = {
  'favicon-16x16.png': 16,
  'favicon-32x32.png': 32,
  'favicon-48x48.png': 48,
  'apple-touch-icon.png': 180,
  'icon-192x192.png': 192,
  'icon-512x512.png': 512,
  'icon-maskable-512x512.png': 512,
}

const CONTENT_TYPES: Record<string, string> = {
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

export function iconContentType(file: string): string {
  return CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream'
}

/** Pack PNG images into one .ico file (PNG frames, supported since Vista). */
export function buildIco(frames: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6 + frames.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(frames.length, 4)
  let offset = header.length
  frames.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16
    header.writeUInt8(size >= 256 ? 0 : size, entry)
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...frames.map(({ png }) => png)])
}

function resizePng(source: Buffer, size: number): Promise<Buffer> {
  return sharp(source)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
}

/** Make one icon file from the uploaded image; null when it has no such form. */
export async function renderIcon(source: Buffer, file: string): Promise<Buffer | null> {
  if (file === 'favicon.ico') {
    const frames = await Promise.all(
      ICO_SIZES.map(async (size) => ({ size, png: await resizePng(source, size) })),
    )
    return buildIco(frames)
  }
  const size = PNG_SIZES[file]
  return size ? resizePng(source, size) : null
}

// Only the current upload is kept: at most one small buffer per icon file.
let rendered: { key: string; files: Map<string, Promise<Buffer | null>> } | null = null

/** Icon made from an uploaded media file, rendered once per upload. */
export function uploadedIcon(
  filename: string,
  version: string,
  file: string,
): Promise<Buffer | null> {
  const key = `${filename}|${version}`
  if (rendered?.key !== key) rendered = { key, files: new Map() }
  const { files } = rendered
  const hit = files.get(file)
  if (hit) return hit
  const source = path.join(
    /* turbopackIgnore: true */ resolveMediaStaticDir(),
    path.basename(filename),
  )
  const result = readFile(source).then((bytes) => renderIcon(bytes, file))
  files.set(file, result)
  result.catch(() => files.delete(file))
  return result
}

/** The icon shipped in `public/`. `file` must be a known icon name. */
export function defaultIcon(file: string): Promise<Buffer> {
  return readFile(path.join(/* turbopackIgnore: true */ process.cwd(), 'public', file))
}
