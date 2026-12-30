import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { Breadcrumbs } from '@/components/Breadcrumbs'
import { JsonLd } from '@/components/JsonLd'
import { MediaImage } from '@/components/MediaImage'
import { PreviewBar } from '@/components/PreviewBar'
import { RichText } from '@/components/RichText'
import { ContactForm } from '@/features/contact-form/components/ContactForm'
import { parseFormDefinition } from '@/features/contact-form/lib/validation'
import type { FeatureFlags } from '@/lib/flags'
import { getFeatureFlags } from '@/lib/flags.server'
import { lexicalToPlainText } from '@/lib/lexical'
import { pageTrail } from '@/lib/breadcrumbs'
import {
  findPublicFormById,
  getSiteContext,
  relationDoc,
  relationId,
  type AnyDoc,
} from '@/lib/public'
import { loadArticleForRender, loadPageForRender } from '@/lib/preview.server'
import { decodeRouteSegment, tryRedirect } from '@/lib/route-redirect'
import { getPageSeo } from '@/lib/seo/effective'
import { buildMetadata } from '@/lib/seo/metadata'
import { buildPageGraph } from '@/lib/seo/schema'
import { articleIdFromSegment, articlePath, pagePath } from '@/lib/urls'

export const dynamic = 'force-dynamic'

const NOT_FOUND_METADATA: Metadata = {
  title: 'الصفحة غير موجودة',
  robots: { index: false, follow: false },
}

type StaticRouteParams = { slug: string[] }

function requestedPathFor(segments: string[]): string {
  return `/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`
}

export async function generateMetadata({
  params,
}: {
  params: Promise<StaticRouteParams>
}): Promise<Metadata> {
  const { slug } = await params
  const segments = (Array.isArray(slug) ? slug : []).map(
    (segment) => decodeRouteSegment(segment) ?? segment,
  )
  if (segments.length !== 1) return NOT_FOUND_METADATA
  const { page, previewing } = await loadPageForRender(segments[0])
  if (!page) return NOT_FOUND_METADATA
  const ctx = await getSiteContext()
  const seo = getPageSeo(page as never, ctx.site, {
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const metadata = buildMetadata(seo)
  return previewing ? { ...metadata, robots: { index: false, follow: false } } : metadata
}

async function FormBlock({
  block,
  flags,
  index,
}: {
  block: AnyDoc
  flags: FeatureFlags
  index: number
}) {
  if (!flags.contactForm) {
    return (
      <p className="surface-panel p-5 text-[var(--color-muted)]" id={`form-block-${index}`}>
        النموذج غير متاح حالياً.
      </p>
    )
  }

  let formDoc: AnyDoc | null = relationDoc(block.form)
  const formId = relationId(block.form)
  if (!formDoc || !Array.isArray(formDoc.fields)) {
    formDoc = formId !== null ? await findPublicFormById(formId) : null
  }
  if (!formDoc) {
    return (
      <p className="surface-panel p-5 text-[var(--color-muted)]" id={`form-block-${index}`}>
        النموذج غير متاح حالياً.
      </p>
    )
  }

  const definition = parseFormDefinition(formDoc)
  if (!definition || definition.fields.length === 0) {
    return (
      <p className="surface-panel p-5 text-[var(--color-muted)]" id={`form-block-${index}`}>
        النموذج غير متاح حالياً.
      </p>
    )
  }

  let confirmation = ''
  try {
    confirmation = lexicalToPlainText(formDoc.confirmationMessage).trim()
  } catch {
    confirmation = ''
  }
  const submitLabel =
    typeof formDoc.submitButtonLabel === 'string' && formDoc.submitButtonLabel.trim()
      ? formDoc.submitButtonLabel.trim()
      : 'إرسال'
  const successMessage =
    confirmation ||
    'شكرًا لتواصلك معنا. تم استلام رسالتك وسيعود إليك فريقنا في أقرب وقت ممكن.'

  return (
    <ContactForm
      formId={(formDoc.id as string | number | undefined) ?? formId ?? ''}
      title={definition.title || 'نموذج التواصل'}
      fields={definition.fields.map((field) => ({
        blockType: field.blockType,
        name: field.name,
        label: field.label,
        required: field.required,
        options: field.options,
      }))}
      submitLabel={submitLabel}
      successMessage={successMessage}
    />
  )
}

/** Static pages `/{slug}`, short article links `/{id}` and unmatched single paths (docs/06 4.8, docs/07 section 1). */
export default async function StaticPage({ params }: { params: Promise<StaticRouteParams> }) {
  const { slug } = await params
  const segments = Array.isArray(slug) ? slug : []
  const requestedPath = requestedPathFor(segments)

  // Multi-segment legacy paths never render; redirect rows are checked first.
  if (segments.length !== 1 || !segments[0]) {
    await tryRedirect(requestedPath)
    notFound()
  }

  const { page, previewing } = await loadPageForRender(segments[0])
  if (!page) {
    // No published page at this path: redirect row, article number, then 404.
    await tryRedirect(requestedPath)
    const articleId = articleIdFromSegment(segments[0])
    const { article } = articleId ? await loadArticleForRender(articleId) : { article: null }
    if (article) permanentRedirect(articlePath(article as never))
    notFound()
  }

  const [flags, ctx] = await Promise.all([getFeatureFlags(), getSiteContext()])
  const site = ctx.site
  const pageTitle = typeof page.title === 'string' ? page.title : ''
  const canonicalPath = pagePath({ slug: String(page.slug) })
  const trail = pageTrail(pageTitle, canonicalPath)
  const seo = getPageSeo(page as never, site, {
    baseUrl: ctx.baseUrl,
    ogLocale: ctx.ogLocale,
  })
  const graph = buildPageGraph(seo, site, ctx.baseUrl, {
    crumbs: trail.schema,
    searchEnabled: flags.search,
  })

  const blocks: AnyDoc[] = Array.isArray(page.layout) ? page.layout : []

  return (
    <>
      <PreviewBar path={canonicalPath} show={previewing} />
      {previewing ? null : <JsonLd graph={graph} />}
      <main id="main" tabIndex={-1} className="site-container pt-6 pb-10">
        <article className="page-shell">
          <div>
            <Breadcrumbs items={trail.visible} />
            <h1 className="article-title" dir="auto">
              {pageTitle}
            </h1>
          </div>

          {blocks.map((block, index) => {
            if (!block || typeof block !== 'object') return null
            if (block.blockType === 'content') {
              return <RichText key={`content-${index}`} content={block.content} />
            }
            if (block.blockType === 'media') {
              const media = relationDoc(block.media)
              if (!media) return null
              const caption =
                (typeof block.caption === 'string' && block.caption.trim()) ||
                (typeof media.caption === 'string' ? media.caption.trim() : '')
              const credit = typeof media.credit === 'string' ? media.credit.trim() : ''
              return (
                <figure key={`media-${index}`} className="page-media-figure">
                  <MediaImage
                    media={media}
                    preferredSize="large"
                    sizes="(max-width: 768px) 100vw, 800px"
                  />
                  {caption || credit ? (
                    <figcaption dir="auto">
                      {caption}
                      {credit ? (
                        <span className="block text-xs mt-1">مصدر الصورة: {credit}</span>
                      ) : null}
                    </figcaption>
                  ) : null}
                </figure>
              )
            }
            if (block.blockType === 'form') {
              return (
                <FormBlock key={`form-${index}`} block={block} flags={flags} index={index} />
              )
            }
            return null
          })}
        </article>
      </main>
    </>
  )
}
