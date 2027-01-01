import type { ReactNode } from 'react'

import { ArticlePanel } from '@/features/article-panel/components/ArticlePanel'

/**
 * Article links clicked inside the site open here, over the current page
 * (ADR-0040). Direct visits, refreshes and search engines get the full page in
 * `article/[id]/[[...slug]]`.
 */
export default function ArticlePanelLayout({ children }: { children: ReactNode }) {
  return <ArticlePanel>{children}</ArticlePanel>
}
