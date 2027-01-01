/** Text preparation for the «استمع» player. Pure, so it can be tested. */

export const SPEECH_RATES = [1, 1.25, 1.5, 0.75] as const

/** Browsers stop long utterances half way, so text is read in short parts. */
const PART_MAX = 180
/** Usual speed of an Arabic news voice; only used to estimate times. */
const CHARS_PER_SECOND = 13

export type SpeechPart = {
  /** Index of the page block (paragraph, heading…) the part belongs to. */
  block: number
  text: string
  /** Characters of all parts before this one. */
  start: number
}

/** Cuts a text after sentences, or between words when a sentence is too long. */
function splitText(text: string): string[] {
  const out: string[] = []
  let current = ''
  const push = (piece: string) => {
    if (current && current.length + 1 + piece.length > PART_MAX) {
      out.push(current)
      current = ''
    }
    current = current ? `${current} ${piece}` : piece
  }
  for (const sentence of text.split(/(?<=[.!?؟؛…:])\s+/u)) {
    if (sentence.length <= PART_MAX) push(sentence)
    else for (const word of sentence.split(' ')) push(word)
  }
  if (current) out.push(current)
  return out
}

export function speechParts(blocks: readonly string[]): { parts: SpeechPart[]; length: number } {
  const parts: SpeechPart[] = []
  let length = 0
  blocks.forEach((value, block) => {
    const text = value.replace(/\s+/gu, ' ').trim()
    if (!text) return
    for (const piece of splitText(text)) {
      parts.push({ block, text: piece, start: length })
      length += piece.length
    }
  })
  return { parts, length }
}

/** The part at a character position, and the start of the word there. */
export function findSpeechPosition(
  parts: readonly SpeechPart[],
  position: number,
): { index: number; offset: number } {
  let index = 0
  while (index < parts.length - 1 && parts[index + 1].start <= position) index += 1
  const part = parts[index]
  if (!part) return { index: 0, offset: 0 }
  const within = Math.min(Math.max(0, position - part.start), part.text.length - 1)
  return { index, offset: within === 0 ? 0 : part.text.lastIndexOf(' ', within) + 1 }
}

/** "3:05" for a number of characters at a speed. */
export function speechClock(chars: number, rate: number): string {
  const seconds = Math.round(Math.max(0, chars) / (CHARS_PER_SECOND * rate))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
