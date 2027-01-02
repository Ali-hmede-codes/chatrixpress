'use client'

import { useEffect, useState } from 'react'

type MediaDoc = {
  id: number | string
  url?: string | null
  sizes?: { small?: { url?: string | null }; thumbnail?: { url?: string | null } }
}

/** Lists hold only picture ids, so their addresses are read once per page, by id. */
export function useMediaThumbnails(
  ids: Array<string | null>,
  apiRoute: string,
): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const key = [...new Set(ids.filter(Boolean))].join(',')
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    fetch(`${apiRoute}/media?depth=0&limit=200&where[id][in]=${key}`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : { docs: [] }))
      .then(({ docs }: { docs: MediaDoc[] }) =>
        setUrls(
          Object.fromEntries(
            docs.map((doc) => [
              String(doc.id),
              doc.sizes?.small?.url || doc.sizes?.thumbnail?.url || doc.url || '',
            ]),
          ),
        ),
      )
      .catch(() => {})
    return () => controller.abort()
  }, [apiRoute, key])
  return urls
}
