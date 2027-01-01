import { NoPageScroll } from '@/features/article-panel/components/ArticlePanel'

/** Shown at once after the click, until the article arrives. */
export default function ArticlePanelLoading() {
  return (
    <NoPageScroll>
      <div className="article-panel-loading" role="status">
        <span className="sr-only">جارٍ تحميل المقال…</span>
        <span className="article-panel-bar" />
        <span className="article-panel-bar" />
        <span className="article-panel-picture" />
        <span className="article-panel-bar" />
        <span className="article-panel-bar" />
        <span className="article-panel-bar" />
      </div>
    </NoPageScroll>
  )
}
