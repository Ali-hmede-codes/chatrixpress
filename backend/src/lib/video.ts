/**
 * Safe article video URL parsing. Only HTTPS YouTube, Vimeo, and direct
 * MP4/WebM/Ogg sources are accepted; arbitrary iframes/scripts are impossible.
 * Embeds use privacy-enhanced hosts and are loaded only after the reader
 * activates the facade player.
 */

import { relativeMediaUrl } from './urls'

export type ParsedVideo =
  | {
      provider: 'youtube' | 'vimeo'
      id: string
      embedUrl: string
      watchUrl: string
      sourceUrl: null
      mimeType: null
    }
  | {
      provider: 'direct'
      id: null
      embedUrl: null
      watchUrl: null
      sourceUrl: string
      mimeType: 'video/mp4' | 'video/webm' | 'video/ogg'
    }

export const VIDEO_MAX_UPLOAD_MB = 200
export const VIDEO_MAX_UPLOAD_BYTES = VIDEO_MAX_UPLOAD_MB * 1024 * 1024
export const VIDEO_ALLOWED_MIME_TYPES = ['video/mp4', 'video/webm', 'video/ogg'] as const
export type VideoMimeType = (typeof VIDEO_ALLOWED_MIME_TYPES)[number]

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,64}$/
const VIMEO_ID = /^\d{3,12}$/

function firstSegment(pathname: string): string {
  return pathname.split('/').filter(Boolean)[0] ?? ''
}

function youtubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  if (host === 'youtu.be') {
    const id = firstSegment(url.pathname)
    return YOUTUBE_ID.test(id) ? id : null
  }
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const path = url.pathname.replace(/\/+$/, '')
    if (path === '/watch') {
      const id = url.searchParams.get('v') ?? ''
      return YOUTUBE_ID.test(id) ? id : null
    }
    const match = /^\/(?:shorts|live|embed)\/([^/]+)$/.exec(path)
    if (match && YOUTUBE_ID.test(match[1])) return match[1]
  }
  return null
}

function vimeoId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  if (host !== 'vimeo.com' && host !== 'player.vimeo.com' && host !== 'm.vimeo.com') {
    return null
  }
  const path = url.pathname.replace(/\/+$/, '')
  const embed = /^\/video\/(\d+)$/.exec(path)
  if (embed && VIMEO_ID.test(embed[1])) return embed[1]
  const candidates = path.split('/').filter((part) => VIMEO_ID.test(part))
  return candidates.length > 0 ? candidates[candidates.length - 1] : null
}

function directMime(url: URL): ParsedVideo | null {
  const lower = url.pathname.toLowerCase()
  for (const [ext, mime] of [
    ['.mp4', 'video/mp4'],
    ['.webm', 'video/webm'],
    ['.ogv', 'video/ogg'],
    ['.ogg', 'video/ogg'],
  ] as const) {
    if (!lower.endsWith(ext)) continue
    return {
      provider: 'direct',
      id: null,
      embedUrl: null,
      watchUrl: null,
      sourceUrl: url.toString(),
      mimeType: mime,
    }
  }
  return null
}

export function parseVideoUrl(value: unknown): ParsedVideo | null {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!raw || raw.length > 500) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (url.username || url.password) return null

  const yt = youtubeId(url)
  if (yt) {
    return {
      provider: 'youtube',
      id: yt,
      embedUrl: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
      watchUrl: `https://www.youtube.com/watch?v=${yt}`,
      sourceUrl: null,
      mimeType: null,
    }
  }

  const vimeo = vimeoId(url)
  if (vimeo) {
    return {
      provider: 'vimeo',
      id: vimeo,
      embedUrl: `https://player.vimeo.com/video/${vimeo}?autoplay=1&dnt=1&title=0&byline=0&portrait=0`,
      watchUrl: `https://vimeo.com/${vimeo}`,
      sourceUrl: null,
      mimeType: null,
    }
  }

  return directMime(url)
}

/** Presence check for cards and labels; full parsing happens on the article. */
export function hasVideoUrl(value: unknown): boolean {
  return parseVideoUrl(value) !== null
}

/** Infer an allowed video MIME type from a filename or URL path. */
export function videoMimeTypeFromName(value: unknown): VideoMimeType | null {
  if (typeof value !== 'string') return null
  const cleaned = value.split(/[?#]/, 1)[0]?.toLowerCase() ?? ''
  if (cleaned.endsWith('.mp4') || cleaned.endsWith('.m4v')) return 'video/mp4'
  if (cleaned.endsWith('.webm')) return 'video/webm'
  if (cleaned.endsWith('.ogv') || cleaned.endsWith('.ogg')) return 'video/ogg'
  return null
}

/**
 * Parse an uploaded `videos` document (or a populated relationship value) as a
 * direct player source. Returns null for bare ids, missing files and non-video
 * documents so callers fall back to the next source.
 */
export function parseUploadedVideo(value: unknown): ParsedVideo | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const doc = value as Record<string, unknown>
  const sourceUrl = relativeMediaUrl(typeof doc.url === 'string' ? doc.url : null)
  if (!sourceUrl) return null

  const declared =
    typeof doc.mimeType === 'string' ? doc.mimeType.toLowerCase() : ''
  const mimeType = (VIDEO_ALLOWED_MIME_TYPES as readonly string[]).includes(declared)
    ? (declared as VideoMimeType)
    : (videoMimeTypeFromName(doc.filename) ?? videoMimeTypeFromName(sourceUrl))
  if (!mimeType) return null

  return {
    provider: 'direct',
    id: null,
    embedUrl: null,
    watchUrl: null,
    sourceUrl,
    mimeType,
  }
}

/** First valid inline `videoEmbed` block in Lexical content, or null. */
export function findInlineVideoBlock(content: unknown): Record<string, unknown> | null {
  if (Array.isArray(content)) {
    for (const child of content) {
      const block = findInlineVideoBlock(child)
      if (block) return block
    }
    return null
  }
  if (!content || typeof content !== 'object') return null
  const record = content as Record<string, unknown>
  if (record.type === 'block' && record.fields && typeof record.fields === 'object') {
    const fields = record.fields as Record<string, unknown>
    if (fields.blockType === 'videoEmbed') {
      if (hasVideoUrl(fields.url) || parseUploadedVideo(fields.video) !== null) return record
    }
  }
  return (
    (Array.isArray(record.children) ? findInlineVideoBlock(record.children) : null) ??
    (record.root ? findInlineVideoBlock(record.root) : null)
  )
}

/** True when Lexical content contains a valid inline `videoEmbed` block. */
export function contentHasVideo(content: unknown): boolean {
  return findInlineVideoBlock(content) !== null
}

/**
 * True when an article has an article-level video (uploaded or URL) or an
 * inline `videoEmbed` block in its Lexical content.
 */
export function articleHasVideo(article: unknown): boolean {
  if (!article || typeof article !== 'object') return false
  const record = article as {
    videoUrl?: unknown
    videoFile?: unknown
    content?: unknown
  }
  if (hasVideoUrl(record.videoUrl) || parseUploadedVideo(record.videoFile) !== null) {
    return true
  }
  return contentHasVideo(record.content)
}

/** Player clock: `0:07`, `12:05`, `1:02:09`. Unknown lengths read as `0:00`. */
export function formatVideoTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = String(total % 60).padStart(2, '0')
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}`
    : `${minutes}:${rest}`
}
