import { describe, expect, it } from 'vitest'

import type { FeatureManifest } from '../../src/features/types'
import { FEATURE_FLAG_KEYS } from '../../src/lib/flags'
import {
  FEATURE_MODULES,
  SCHEMA_FEATURE_KEYS,
  getFeatureManifest,
  validateFeatureRegistry,
} from '../../src/features/registry'

describe('feature registry', () => {
  it('is valid: unique keys, valid flag references, valid dependencies, removal notes', () => {
    expect(validateFeatureRegistry()).toEqual([])
  })

  it('registers each of the eleven flag keys to a module', () => {
    const flags = FEATURE_MODULES.map((m) => m.flag).filter(Boolean)
    for (const key of FEATURE_FLAG_KEYS) {
      expect(flags).toContain(key)
    }
  })

  it('declares the schema-owning feature keys', () => {
    for (const key of SCHEMA_FEATURE_KEYS) {
      expect(getFeatureManifest(key)).not.toBeNull()
    }
  })

  it('rejects duplicate keys, unknown flags, missing deps and self-dependency', () => {
    const bad = validateFeatureRegistry([
      ...FEATURE_MODULES,
      {
        key: 'tags',
        title: 'مكرر',
        flag: 'unknownFlag' as never,
        dependsOn: ['tags', 'missing'],
        removal: '',
      } as unknown as FeatureManifest,
    ])
    expect(bad.some((e) => e.includes('مكرر') || e.includes('مكرر:') || e.includes('tags'))).toBe(true)
    expect(bad.some((e) => e.includes('unknownFlag'))).toBe(true)
    expect(bad.some((e) => e.includes('missing'))).toBe(true)
    expect(bad.some((e) => e.includes('نفسها'))).toBe(true)
    expect(bad.some((e) => e.includes('ملاحظات'))).toBe(true)
  })
})
