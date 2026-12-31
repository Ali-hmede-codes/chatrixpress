import { describe, expect, it } from 'vitest'

import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAG_KEYS,
  FEATURE_FLAG_LABELS,
  isFlagEnabled,
  isFeatureFlagKey,
  resolveFeatureFlags,
  validateFeatureFlagDependencies,
} from '../../src/lib/flags'

describe('feature flags', () => {
  it('defines the eleven documented flags, all default true with Arabic labels', () => {
    expect([...FEATURE_FLAG_KEYS]).toEqual([
      'search',
      'contactForm',
      'tags',
      'tagPages',
      'breaking',
      'trending',
      'trendingPage',
      'relatedArticles',
      'shareButtons',
      'readingTime',
      'stories',
    ])
    expect(FEATURE_FLAG_KEYS).toHaveLength(11)
    for (const key of FEATURE_FLAG_KEYS) {
      expect(DEFAULT_FEATURE_FLAGS[key]).toBe(true)
      expect(FEATURE_FLAG_LABELS[key].label.length).toBeGreaterThan(0)
      expect(FEATURE_FLAG_LABELS[key].description.length).toBeGreaterThan(0)
    }
  })

  it('coerces missing/invalid stored values to defaults but keeps explicit false', () => {
    expect(resolveFeatureFlags(null)).toEqual(DEFAULT_FEATURE_FLAGS)
    expect(resolveFeatureFlags({ search: false, tags: 'no', contactForm: 0 })).toEqual({
      ...DEFAULT_FEATURE_FLAGS,
      search: false,
    })
    expect(resolveFeatureFlags({ trending: false, trendingPage: false })).toMatchObject({
      trending: false,
      trendingPage: false,
    })
  })

  it('rejects invalid dependency combinations with Arabic messages', () => {
    const a = validateFeatureFlagDependencies({ tags: false, tagPages: true })
    expect(a?.code).toBe('TAG_PAGES_REQUIRE_TAGS')
    expect(a?.message).toMatch(/الوسوم/)

    const b = validateFeatureFlagDependencies({ trending: false, trendingPage: true })
    expect(b?.code).toBe('TRENDING_PAGE_REQUIRES_TRENDING')
    expect(b?.message).toMatch(/رائج/)

    expect(validateFeatureFlagDependencies({ tags: true, tagPages: true })).toBeNull()
    expect(validateFeatureFlagDependencies({ tags: false, tagPages: false })).toBeNull()
    expect(validateFeatureFlagDependencies({ trending: false, trendingPage: false })).toBeNull()
    expect(validateFeatureFlagDependencies(DEFAULT_FEATURE_FLAGS)).toBeNull()
  })

  it('validates keys and reads booleans safely', () => {
    expect(isFeatureFlagKey('tags')).toBe(true)
    expect(isFeatureFlagKey('other')).toBe(false)
    const flags = resolveFeatureFlags({ search: false })
    expect(isFlagEnabled(flags, 'search')).toBe(false)
    expect(isFlagEnabled(flags, 'tags')).toBe(true)
  })
})
