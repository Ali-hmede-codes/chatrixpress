import { describe, expect, it } from 'vitest'

import { suggestionIndex } from '../../src/features/related-articles/lib/suggest'
import { commonTopics } from '../../src/features/tags/lib/topics'
import { findSpeechPosition, speechClock, speechParts } from '../../src/lib/speech'

const p = { type: 'paragraph', children: [{ type: 'text', text: 'نص' }] }
const empty = { type: 'paragraph', children: [] }
const heading = { type: 'heading', children: [{ type: 'text', text: 'عنوان' }] }
const list = { type: 'list', children: [] }

describe('listening to an article', () => {
  it('keeps every word, in order, in short parts', () => {
    const long = `${'كلمة طويلة في جملة بلا نهاية '.repeat(20)}انتهت.`
    const { parts, length } = speechParts(['عنوان', '', long, 'جملة أولى. جملة ثانية؟'])
    expect(parts.every((part) => part.text.length <= 180)).toBe(true)
    expect(parts.filter((part) => part.block === 2).map((part) => part.text).join(' ')).toBe(long)
    expect([...new Set(parts.map((part) => part.block))]).toEqual([0, 2, 3])
    expect(length).toBe(parts.reduce((sum, part) => sum + part.text.length, 0))
    for (const [index, part] of parts.entries()) {
      expect(part.start).toBe(index ? parts[index - 1].start + parts[index - 1].text.length : 0)
    }
  })

  it('continues at the start of a word', () => {
    const { parts } = speechParts(['واحد اثنان ثلاثة', 'أربعة خمسة'])
    expect(findSpeechPosition(parts, 0)).toEqual({ index: 0, offset: 0 })
    expect(findSpeechPosition(parts, 7)).toEqual({ index: 0, offset: 5 })
    expect(findSpeechPosition(parts, parts[1].start)).toEqual({ index: 1, offset: 0 })
    expect(findSpeechPosition(parts, 9999).index).toBe(1)
    expect(findSpeechPosition([], 5)).toEqual({ index: 0, offset: 0 })
  })

  it('estimates the time at each speed', () => {
    expect(speechClock(0, 1)).toBe('0:00')
    expect(speechClock(13 * 65, 1)).toBe('1:05')
    expect(speechClock(13 * 60, 1.5)).toBe('0:40')
  })
})

describe('suggested stories inside the text', () => {
  it('stands after the fifth paragraph, and only when text follows', () => {
    expect(suggestionIndex([p, p, p, p, p, p])).toBe(4)
    expect(suggestionIndex([p, p, empty, p, p, p, heading, p])).toBe(5)
    expect(suggestionIndex([p, p, p, p, p])).toBeNull()
    expect(suggestionIndex([p, p, p, p, p, heading])).toBeNull()
    expect(suggestionIndex(undefined)).toBeNull()
  })

  it('never stands with an ad or before a list', () => {
    expect(suggestionIndex([p, p, p, p, p, p, p], [2, 4])).toBe(5)
    expect(suggestionIndex([p, p, p, p, p, list, p, p])).toBe(6)
  })
})

describe('topics bar', () => {
  it('puts the most used tags first and skips broken ones', () => {
    const tag = (slug: string) => ({ title: `#${slug}`, slug })
    const topics = commonTopics(
      [{ tags: [tag('a'), tag('b')] }, { tags: [tag('b'), 7, null, { title: 'x' }] }, {}, { tags: [tag('c')] }],
      2,
    )
    expect(topics.map((topic) => topic.slug)).toEqual(['b', 'a'])
  })
})
