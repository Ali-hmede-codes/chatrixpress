import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { ARTICLE_STEPS, articleChecks } from '../../src/components/admin/article-steps'
import { isSettingsPath, SETTINGS_GROUPS } from '../../src/components/admin/settings-links'

const textContent = (text: string) => ({
  root: {
    type: 'root',
    children: [{ type: 'paragraph', children: [{ type: 'text', text }] }],
  },
})

describe('article steps', () => {
  it('points every missing item at the step that has its field', () => {
    const checks = articleChecks({})
    expect(checks.every((check) => !check.done)).toBe(true)
    expect(Object.fromEntries(checks.map((check) => [check.key, ARTICLE_STEPS[check.step]]))).toEqual({
      title: 'الكتابة',
      content: 'الكتابة',
      coverImage: 'الصورة',
      category: 'التصنيف',
    })
  })

  it('is ready only when nothing required is missing', () => {
    const ready = { title: 'خبر', content: textContent('نص'), coverImage: 3, category: { id: 2 } }
    expect(articleChecks(ready).every((check) => check.done)).toBe(true)
  })

  it('does not count spaces as a title or an empty body as text', () => {
    const checks = articleChecks({ title: '  ', content: textContent(' '), coverImage: 3, category: 2 })
    expect(checks.filter((check) => !check.done).map((check) => check.key)).toEqual(['title', 'content'])
  })
})

describe('settings page', () => {
  const links = SETTINGS_GROUPS.flatMap((group) => group.links)

  it('lists each screen once, with an icon that exists', () => {
    expect(new Set(links.map((link) => link.href)).size).toBe(links.length)
    for (const link of links) {
      expect(existsSync(path.resolve('public/admin-icons', `${link.icon}.svg`)), link.icon).toBe(true)
    }
  })

  it('recognises settings screens and the pages under them', () => {
    expect(isSettingsPath('/admin/settings')).toBe(true)
    expect(isSettingsPath('/admin/globals/header')).toBe(true)
    expect(isSettingsPath('/admin/collections/users/4')).toBe(true)
    expect(isSettingsPath('/admin/collections/articles')).toBe(false)
  })
})
