'use client'

import { Play } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { ListShell, useAdminList } from './ListShell'

type StoryItem = {
  id: number | string
  title?: string | null
  published?: boolean | null
  homeDuration?: string | null
  homeUntil?: string | null
  cover?: unknown
  slides?: Array<{ image?: unknown }> | null
}

type MediaDoc = {
  id: number | string
  url?: string | null
  sizes?: { small?: { url?: string | null }; thumbnail?: { url?: string | null } }
}

const idOf = (value: unknown): string | null => {
  const id = value && typeof value === 'object' ? (value as { id?: unknown }).id : value
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null
}

const pictureOf = (doc: StoryItem) =>
  idOf(doc.cover) ?? doc.slides?.map((slide) => idOf(slide.image)).find(Boolean) ?? null

function statusOf(doc: StoryItem): string {
  if (!doc.published) return 'مخفية'
  if (doc.homeDuration === 'always' || Date.parse(doc.homeUntil ?? '') > Date.now()) {
    return 'في الصفحة الرئيسية'
  }
  return 'في صفحة القصص فقط'
}

/** The list holds only picture ids, so their addresses are read once per page. */
function usePictures(ids: string[], apiRoute: string): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const key = ids.join(',')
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

/** Tile view for the Stories tab: picture, title, and where the story shows now. */
export function StoryGallery() {
  const { docs, total, adminRoute, apiRoute } = useAdminList<StoryItem>()
  const pictures = usePictures(
    docs.map(pictureOf).filter((id): id is string => id !== null),
    apiRoute,
  )
  if (docs.length === 0) return null

  return (
    <ListShell summary={`القصص: ${total}`} layout="media">
      {docs.map((doc) => {
        const title = doc.title?.trim() || 'قصة بلا عنوان'
        const source = pictures[pictureOf(doc) ?? '']
        return (
          <Link
            key={doc.id}
            aria-label={`تعديل القصة: ${title}`}
            className="cp-tile"
            href={`${adminRoute}/collections/stories/${encodeURIComponent(String(doc.id))}`}
            prefetch={false}
          >
            <span className="cp-tile__media cp-tile__media--story">
              {source ? (
                <img alt="" decoding="async" loading="lazy" src={source} />
              ) : (
                <span className="cp-tile__play" aria-hidden="true">
                  <Play fill="currentColor" size={20} strokeWidth={1.5} />
                </span>
              )}
            </span>
            <span className="cp-tile__body">
              <strong title={title}>{title}</strong>
              <span className="cp-tile__meta">
                {statusOf(doc)} · الشرائح: {doc.slides?.length ?? 0}
              </span>
            </span>
          </Link>
        )
      })}
    </ListShell>
  )
}
