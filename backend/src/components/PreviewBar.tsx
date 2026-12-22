import { getPreviewContext } from '@/lib/preview.server'

/**
 * Visible banner shown only when an authenticated staff member is viewing a
 * draft through Next draft mode. The exit form is a POST so it can disable
 * draft mode without enabling it through a GET request.
 */
export async function PreviewBar({ path, show }: { path: string; show: boolean }) {
  if (!show) return null
  const preview = await getPreviewContext()
  if (!preview.user) return null

  return (
    <div className="preview-bar" role="status">
      <div className="site-container preview-bar-inner">
        <span>وضع المعاينة: أنت تشاهد نسخة غير منشورة من هذا المحتوى.</span>
        <form action="/next/preview/exit" method="post">
          <input type="hidden" name="path" value={path} />
          <button type="submit" className="btn btn-primary">
            إنهاء المعاينة
          </button>
        </form>
      </div>
    </div>
  )
}
