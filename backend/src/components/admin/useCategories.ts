'use client'

import { useConfig } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import { parentIdOf } from '@/lib/categories'
import { sortCategoriesForNav } from '@/lib/header-nav'

export type AdminCategory = {
  id: number | string
  title: string
  parent: number | string | null
  navOrder?: number | null
  createdAt?: string
}

const MAX_AGE_MS = 30_000

let cached: { at: number; request: Promise<AdminCategory[]> } | undefined

function loadCategories(apiRoute: string, fresh: boolean): Promise<AdminCategory[]> {
  if (!fresh && cached && Date.now() - cached.at < MAX_AGE_MS) return cached.request
  const request = fetch(`${apiRoute}/categories?limit=500&depth=0`, { credentials: 'include' })
    .then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const { docs = [] } = (await response.json()) as { docs?: Array<Record<string, unknown>> }
      const list = docs.map((doc) => ({
        ...doc,
        title: typeof doc.title === 'string' ? doc.title.trim() : '',
        parent: parentIdOf(doc.parent as never),
      }))
      return sortCategoriesForNav(list as never) as unknown as AdminCategory[]
    })
    .catch((error: unknown) => {
      // Let the next field try again instead of keeping the failure.
      cached = undefined
      throw error
    })
  cached = { at: Date.now(), request }
  return request
}

/** Every category in the order readers see it. One request serves the whole form. */
export function useCategories() {
  const { config } = useConfig()
  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')
  const [categories, setCategories] = useState<AdminCategory[] | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(
    (fresh = false) =>
      loadCategories(apiRoute, fresh).then(
        (list) => {
          setCategories(list)
          setFailed(false)
        },
        () => setFailed(true),
      ),
    [apiRoute],
  )

  useEffect(() => {
    void load()
  }, [load])

  return { categories, failed, reload: () => load(true) }
}

/** The id inside a relationship value, whatever shape the form holds. */
export function relationIdOf(value: unknown): string | null {
  const id = value && typeof value === 'object' ? (value as { id?: unknown }).id : value
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}
