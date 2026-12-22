/**
 * Server-side validation for directly uploaded video files (docs ADR-0010).
 * The picker MIME list is only a hint; the real bytes must carry a known
 * MP4/WebM/Ogg signature and stay under the configured size limit.
 */

import {
  VIDEO_MAX_UPLOAD_BYTES,
  type VideoMimeType,
} from './video'

export type VideoInspection =
  | { ok: true; mimeType: VideoMimeType; extension: 'mp4' | 'webm' | 'ogv' }
  | { ok: false; message: string }

const EBML_HEADER = Buffer.from([0x1a, 0x45, 0xdf, 0xa3])
const WEBM_MARKER = Buffer.from('webm', 'ascii')
const OGG_THEORA_MARKER = Buffer.from('theora', 'ascii')

function startsWith(buffer: Buffer, header: Buffer): boolean {
  return buffer.length >= header.length && buffer.subarray(0, header.length).equals(header)
}

function isMp4(buffer: Buffer): boolean {
  if (buffer.length < 12) return false
  if (buffer.toString('ascii', 4, 8) !== 'ftyp') return false
  const brand = buffer.toString('ascii', 8, 12)
  // QuickTime (.mov) and audio-only M4A are not allowed video uploads.
  return brand !== 'qt  ' && brand !== 'M4A '
}

function isWebm(buffer: Buffer): boolean {
  if (buffer.length < 12) return false
  if (!startsWith(buffer, EBML_HEADER)) return false
  return buffer.subarray(0, Math.min(buffer.length, 128)).includes(WEBM_MARKER)
}

function isOggVideo(buffer: Buffer): boolean {
  if (buffer.length < 16) return false
  if (buffer.toString('ascii', 0, 4) !== 'OggS') return false
  // Accept Ogg only when it carries a Theora video stream (not audio-only Ogg).
  return buffer.subarray(0, Math.min(buffer.length, 4096)).includes(OGG_THEORA_MARKER)
}

export function inspectVideoBuffer(
  buffer: Buffer,
  declaredSize: number = buffer.length,
): VideoInspection {
  if (!buffer || buffer.length === 0) {
    return { ok: false, message: 'تعذّرت قراءة ملف الفيديو.' }
  }
  if (buffer.length > VIDEO_MAX_UPLOAD_BYTES || declaredSize > VIDEO_MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      message: 'حجم الفيديو يتجاوز الحد الأقصى 200 ميغابايت. اضغط المقطع أو اختر ملفًا أصغر.',
    }
  }
  if (isMp4(buffer)) return { ok: true, mimeType: 'video/mp4', extension: 'mp4' }
  if (isWebm(buffer)) return { ok: true, mimeType: 'video/webm', extension: 'webm' }
  if (isOggVideo(buffer)) return { ok: true, mimeType: 'video/ogg', extension: 'ogv' }
  return {
    ok: false,
    message: 'صيغة الفيديو غير مدعومة. الصيغ المسموحة: MP4 وWebM وOgg (فيديو Theora).',
  }
}
