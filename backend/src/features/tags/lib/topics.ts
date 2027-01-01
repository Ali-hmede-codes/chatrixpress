export type Topic = { title: string; slug: string }

/** Tags used most in the given stories; equal ones keep the order of the stories. */
export function commonTopics(
  articles: ReadonlyArray<Record<string, unknown>>,
  limit: number,
): Topic[] {
  const found = new Map<string, Topic & { count: number }>()
  for (const article of articles) {
    for (const tag of Array.isArray(article.tags) ? article.tags : []) {
      const title = typeof tag?.title === 'string' ? tag.title.trim() : ''
      const slug = typeof tag?.slug === 'string' ? tag.slug.trim() : ''
      if (!title || !slug) continue
      const known = found.get(slug)
      if (known) known.count += 1
      else found.set(slug, { title, slug, count: 1 })
    }
  }
  return [...found.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map(({ title, slug }) => ({ title, slug }))
}
