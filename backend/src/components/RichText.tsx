import { Fragment, type ReactNode } from 'react'

import { headingId } from '@/lib/format'
import { isSafeLinkUrl, lexicalBlockClasses } from '@/lib/lexical'
import { parseUploadedVideo, parseVideoUrl } from '@/lib/video'
import { InlineVideo } from './InlineVideo'
import { MediaImage } from './MediaImage'

/**
 * Safe Lexical JSON renderer for Payload richText fields (docs/04 section 7,
 * docs/06 section 4.3). Allowlists node types; link URLs are validated with
 * `isSafeLinkUrl` and unsafe links degrade to plain text. Never renders raw
 * HTML.
 */

type LexicalNode = {
  type?: string
  tag?: string
  format?: number | string
  text?: string
  listType?: string
  url?: string
  fields?: {
    url?: string
    newTab?: boolean
    linkType?: string
    doc?: unknown
    blockType?: string
    title?: string
    caption?: string
    [key: string]: unknown
  }
  value?: unknown
  relationTo?: string
  children?: LexicalNode[]
  [key: string]: unknown
}

type RenderContext = {
  headingIndex: number
  /** Extra element inside main headings, for example a copy-link button. */
  headingAction?: (id: string) => ReactNode
}

const TEXT_FORMAT = {
  bold: 1,
  italic: 2,
  strikethrough: 4,
  underline: 8,
  code: 16,
  subscript: 32,
  superscript: 64,
} as const

function hasFormat(format: number | string | undefined, bit: number): boolean {
  if (typeof format === 'number') return (format & bit) === bit
  if (typeof format === 'string') {
    const value = Number(format)
    return Number.isFinite(value) && (value & bit) === bit
  }
  return false
}

function renderText(node: LexicalNode, key: string): ReactNode {
  let content: ReactNode = node.text ?? ''
  if (hasFormat(node.format, TEXT_FORMAT.code)) content = <code key={`${key}-c`}>{content}</code>
  if (hasFormat(node.format, TEXT_FORMAT.bold)) content = <strong key={`${key}-b`}>{content}</strong>
  if (hasFormat(node.format, TEXT_FORMAT.italic)) content = <em key={`${key}-i`}>{content}</em>
  if (hasFormat(node.format, TEXT_FORMAT.underline)) content = <u key={`${key}-u`}>{content}</u>
  if (hasFormat(node.format, TEXT_FORMAT.strikethrough)) content = <s key={`${key}-s`}>{content}</s>
  if (hasFormat(node.format, TEXT_FORMAT.subscript)) content = <sub key={`${key}-sub`}>{content}</sub>
  if (hasFormat(node.format, TEXT_FORMAT.superscript)) content = <sup key={`${key}-sup`}>{content}</sup>
  return content
}

function linkHref(node: LexicalNode): string | null {
  const fields = node.fields && typeof node.fields === 'object' ? node.fields : null
  const candidates = [fields?.url, node.url]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim()
  }
  return null
}

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href) || /^mailto:/i.test(href)
}

function renderNode(node: LexicalNode, key: string, ctx: RenderContext): ReactNode {
  if (!node || typeof node !== 'object') return null
  const type = node.type

  switch (type) {
    case 'text':
      return <span key={key}>{renderText(node, key)}</span>
    case 'linebreak':
      return <br key={key} />
    case 'paragraph': {
      const children = renderChildren(node, key, ctx)
      const className = lexicalBlockClasses(node)
      if (children.length === 0) return <p className={className} key={key} />
      return <p className={className} key={key}>{children}</p>
    }
    case 'heading': {
      const allowed = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
      const tag = typeof node.tag === 'string' && allowed.has(node.tag) ? node.tag : 'h2'
      const children = renderChildren(node, key, ctx)
      const className = lexicalBlockClasses(node)
      const firstText = collectText(node).trim()
      const id = headingId(firstText, `heading-${(ctx.headingIndex += 1)}`)
      const action = firstText ? ctx.headingAction?.(id) : null
      if (tag === 'h1') return <h2 className={className} key={key} id={id}>{children}{action}</h2>
      if (tag === 'h3') return <h3 className={className} key={key} id={id}>{children}{action}</h3>
      if (tag === 'h4') return <h4 className={className} key={key} id={id}>{children}</h4>
      if (tag === 'h5') return <h5 className={className} key={key} id={id}>{children}</h5>
      if (tag === 'h6') return <h6 className={className} key={key} id={id}>{children}</h6>
      return <h2 className={className} key={key} id={id}>{children}{action}</h2>
    }
    case 'list': {
      const ordered = node.listType === 'number' || node.tag === 'ol'
      const children = renderChildren(node, key, ctx)
      return ordered ? <ol key={key}>{children}</ol> : <ul key={key}>{children}</ul>
    }
    case 'listitem': {
      const children = renderChildren(node, key, ctx)
      return <li className={lexicalBlockClasses(node)} key={key}>{children}</li>
    }
    case 'quote': {
      const children = renderChildren(node, key, ctx)
      return <blockquote className={lexicalBlockClasses(node)} key={key}>{children}</blockquote>
    }
    case 'link':
    case 'autolink': {
      const href = linkHref(node)
      const children = renderChildren(node, key, ctx)
      if (!href || !isSafeLinkUrl(href)) return <span key={key}>{children}</span>
      const external = isExternal(href)
      const newTab =
        node.fields && typeof node.fields === 'object' && node.fields.newTab === false
          ? false
          : external
      return (
        <a
          key={key}
          href={href}
          {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          {...(external ? { rel: 'noopener noreferrer' } : {})}
        >
          {children}
        </a>
      )
    }
    case 'horizontalrule':
      return <hr key={key} />
    case 'block': {
      const fields = node.fields
      if (!fields || fields.blockType !== 'videoEmbed') return null
      const upload = fields.video && typeof fields.video === 'object' ? fields.video : null
      const uploadTitle =
        upload && typeof (upload as { title?: unknown }).title === 'string'
          ? String((upload as { title?: unknown }).title).trim()
          : ''
      const video = parseUploadedVideo(upload) ?? parseVideoUrl(fields.url)
      if (!video) return null
      const title =
        typeof fields.title === 'string' && fields.title.trim()
          ? fields.title.trim()
          : uploadTitle || null
      const caption =
        typeof fields.caption === 'string' && fields.caption.trim()
          ? fields.caption.trim()
          : null
      return <InlineVideo key={key} video={video} title={title} caption={caption} />
    }
    case 'upload':
    case 'image': {
      const media = node.value && typeof node.value === 'object' ? node.value : null
      if (!media) return null
      return (
        <figure key={key}>
          <MediaImage media={media} preferredSize="large" sizes="(max-width: 768px) 100vw, 760px" />
          {typeof (media as { caption?: unknown }).caption === 'string' &&
          (media as { caption?: string }).caption ? (
            <figcaption>{(media as { caption?: string }).caption}</figcaption>
          ) : null}
        </figure>
      )
    }
    default: {
      const children = renderChildren(node, key, ctx)
      if (children.length === 0) return null
      return <div key={key}>{children}</div>
    }
  }
}

function collectText(node: LexicalNode): string {
  if (typeof node.text === 'string') return node.text
  if (!Array.isArray(node.children)) return ''
  return node.children.map((child) => collectText(child)).join('')
}

function renderChildren(
  node: LexicalNode,
  key: string,
  ctx: RenderContext,
): ReactNode[] {
  if (!Array.isArray(node.children)) return []
  return node.children.map((child, index) => renderNode(child, `${key}-${index}`, ctx))
}

export function RichText({
  content,
  className,
  insertAfter,
  headingAction,
}: {
  content: unknown
  className?: string
  /** Extra elements to place after a top-level block, by the block's index. */
  insertAfter?: ReadonlyMap<number, ReactNode>
  headingAction?: (id: string) => ReactNode
}) {
  if (!content || typeof content !== 'object') return null
  const record = content as LexicalNode
  const root: LexicalNode =
    record.root && typeof record.root === 'object' ? (record.root as LexicalNode) : record
  if (!Array.isArray(root.children)) return null
  const ctx: RenderContext = { headingIndex: 0, headingAction }
  const children = root.children.flatMap((child, index) => {
    const block = renderNode(child, `n${index}`, ctx)
    const extra = insertAfter?.get(index)
    return extra ? [block, <Fragment key={`x${index}`}>{extra}</Fragment>] : [block]
  })
  return <div className={className ? `prose-rtl ${className}` : 'prose-rtl'}>{children}</div>
}
