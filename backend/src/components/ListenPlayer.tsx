'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { findSpeechPosition, SPEECH_RATES, speechClock, speechParts } from '@/lib/speech'
import type { SpeechPart } from '@/lib/speech'
import { PauseIcon, PlayIcon } from './icons'

const SPOKEN_CLASS = 'is-spoken'

function arabicVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? []
  const arabic = voices.filter((voice) => /^ar\b/i.test(voice.lang.replace('_', '-')))
  return arabic.find((voice) => voice.default) ?? arabic[0] ?? null
}

// Voices often arrive a moment after the page.
function subscribeVoices(onChange: () => void) {
  const synth = window.speechSynthesis
  synth?.addEventListener?.('voiceschanged', onChange)
  return () => synth?.removeEventListener?.('voiceschanged', onChange)
}

/** The story as it stands on the page, without ads, suggestions and buttons. */
function readBlocks(bodyId: string): { elements: HTMLElement[]; texts: string[] } {
  const elements = [
    ...document.querySelectorAll<HTMLElement>(
      ['p', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul > li', 'ol > li']
        .map((selector) => `#${bodyId} > .prose-rtl > ${selector}`)
        .join(','),
    ),
  ]
  const texts = elements.map((element) => {
    const copy = element.cloneNode(true) as HTMLElement
    copy.querySelectorAll('button, [role="status"]').forEach((extra) => extra.remove())
    return copy.textContent ?? ''
  })
  return { elements, texts }
}

/**
 * «استمع إلى المقال»: reads the story with the Arabic voice of the reader's own
 * device. No audio files and no outside service of ours. Where the device has
 * no Arabic voice the player is not shown.
 */
export function ListenPlayer({ bodyId, length }: { bodyId: string; length: number }) {
  const available = useSyncExternalStore(
    subscribeVoices,
    () => arabicVoice() !== null,
    () => false,
  )
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [total, setTotal] = useState(Math.max(1, length))
  const [rate, setRate] = useState<number>(SPEECH_RATES[0])
  const [failed, setFailed] = useState(false)

  const story = useRef<{ parts: SpeechPart[]; elements: HTMLElement[] } | null>(null)
  // Events of an utterance that was replaced or stopped are ignored.
  const session = useRef(0)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const seekTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const mark = useCallback((element: HTMLElement | null) => {
    story.current?.elements.forEach((item) => item.classList.toggle(SPOKEN_CLASS, item === element))
  }, [])

  const stop = useCallback(() => {
    session.current += 1
    clearTimeout(seekTimer.current)
    window.speechSynthesis?.cancel()
    mark(null)
    setPlaying(false)
  }, [mark])

  const loadStory = () => {
    if (!story.current) {
      const { elements, texts } = readBlocks(bodyId)
      const { parts, length: chars } = speechParts(texts)
      story.current = { parts, elements }
      setTotal(Math.max(1, chars))
    }
    return story.current
  }

  const speak = (from: number, speed: number) => {
    const voice = arabicVoice()
    const { parts, elements } = loadStory()
    if (!voice || parts.length === 0) return
    window.speechSynthesis.cancel()
    const current = (session.current += 1)
    setFailed(false)
    setPlaying(true)

    const next = (index: number, offset: number) => {
      const part = parts[index]
      if (!part) {
        stop()
        setPosition(0)
        return
      }
      const speech = new SpeechSynthesisUtterance(part.text.slice(offset))
      speech.voice = voice
      speech.lang = voice.lang
      speech.rate = speed
      speech.onboundary = (event) => {
        if (session.current === current) setPosition(part.start + offset + event.charIndex)
      }
      speech.onend = () => {
        if (session.current === current) next(index + 1, 0)
      }
      speech.onerror = () => {
        if (session.current !== current) return
        stop()
        setFailed(true)
      }
      // Kept in a ref: some browsers drop the events of one nobody holds.
      utterance.current = speech
      setPosition(part.start + offset)
      mark(elements[part.block] ?? null)
      window.speechSynthesis.speak(speech)
    }

    const { index, offset } = findSpeechPosition(parts, from)
    next(index, offset)
  }

  useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [stop])

  if (!available || length === 0) return null

  const onSeek = (value: number) => {
    loadStory()
    setPosition(value)
    if (!playing) return
    clearTimeout(seekTimer.current)
    seekTimer.current = setTimeout(() => speak(value, rate), 200)
  }

  const onRate = () => {
    const index = (SPEECH_RATES as readonly number[]).indexOf(rate)
    const faster = SPEECH_RATES[(index + 1) % SPEECH_RATES.length]
    setRate(faster)
    if (playing) speak(position, faster)
  }

  const shown = Math.min(position, total)
  return (
    <section className="listen" aria-label="استمع إلى المقال">
      <div className="listen-head">
        <span>استمع إلى المقال</span>
        <span className="listen-note" role="status">
          {failed ? 'تعذّر تشغيل الصوت على هذا الجهاز.' : 'بصوت آلي'}
        </span>
      </div>
      {/* Left to right like every player, also the video player here. */}
      <div className="listen-controls" dir="ltr">
        <button
          type="button"
          className="listen-play"
          onClick={() => (playing ? stop() : speak(position, rate))}
          aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <span className="listen-time">{speechClock(shown, rate)}</span>
        <input
          type="range"
          className="listen-range"
          min={0}
          max={total}
          value={shown}
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-label="موضع القراءة"
          aria-valuetext={`${speechClock(shown, rate)} من ${speechClock(total, rate)}`}
          style={{ '--played': `${(shown / total) * 100}%` } as React.CSSProperties}
        />
        <span className="listen-time">{speechClock(total, rate)}</span>
        <button
          type="button"
          className="listen-rate"
          onClick={onRate}
          aria-label={`سرعة القراءة: ${rate}`}
        >
          {rate}x
        </button>
      </div>
    </section>
  )
}
