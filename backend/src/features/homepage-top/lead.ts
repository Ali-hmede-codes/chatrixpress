type IdentifiedArticle = { id: string | number }

/**
 * The top lead block is automatic: newest published articles from every
 * category. Active breaking articles are skipped for the main/secondary slots
 * so the lead does not repeat the ticker highlight.
 */
export function selectHomepageLeadStories<T extends IdentifiedArticle>(
  latest: T[],
  breakingIds: Array<string | number> = [],
  secondaryLimit = 4,
): { main: T | null; secondary: T[] } {
  const latestDocs = Array.isArray(latest) ? latest : []
  const breakingKeys = new Set(breakingIds.map((id) => String(id)))
  const main =
    latestDocs.find((doc) => !breakingKeys.has(String(doc.id))) ??
    latestDocs[0] ??
    null
  if (!main) return { main: null, secondary: [] }

  const excluded = new Set<string>([String(main.id), ...breakingKeys])
  const secondary: T[] = []
  const limit = Number.isFinite(secondaryLimit)
    ? Math.max(0, Math.trunc(secondaryLimit))
    : 4
  for (const doc of latestDocs) {
    if (secondary.length >= limit) break
    const key = String(doc.id)
    if (excluded.has(key)) continue
    excluded.add(key)
    secondary.push(doc)
  }
  return { main, secondary }
}

/** Combine the automatic lead and newest fill into the top layout's 8 slots. */
export function selectHomepageTopArticles<T extends IdentifiedArticle>(
  main: T | null,
  secondary: T[],
  latest: T[],
  limit = 8,
): T[] {
  if (!main) return []
  const out: T[] = []
  const seen = new Set<string>()
  const max = Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : 8
  for (const doc of [main, ...(secondary ?? []), ...(latest ?? [])]) {
    if (!doc) continue
    const key = String(doc.id)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(doc)
    if (out.length >= max) break
  }
  return out
}
