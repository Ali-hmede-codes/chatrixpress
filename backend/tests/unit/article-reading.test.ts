import { describe, expect, it } from 'vitest'

import { suggestionIndex } from '../../src/features/related-articles/lib/suggest'
import { commonTopics } from '../../src/features/tags/lib/topics'

const p = { type: 'paragraph', children: [{ type: 'text', text: 'نص' }] }
const empty = { type: 'paragraph', children: [] }
const heading = { type: 'heading', children: [{ type: 'text', text: 'عنوان' }] }
const list = { type: 'list', children: [] }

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
