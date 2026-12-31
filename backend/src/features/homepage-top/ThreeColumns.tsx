import Link from 'next/link'

import { AuthorAvatar } from '@/components/AuthorAvatar'
import { MediaImage } from '@/components/MediaImage'
import {
  quickNewsMediaLabel,
  quickNewsMediaView,
  QuickNewsThumb,
} from '@/components/QuickNewsMedia'
import { QuickNewsMediaButton } from '@/components/QuickNewsMediaButton'
import { PlayIcon } from '@/components/icons'
import { articleCopy } from '@/features/homepage-sections/components/ArticleVisuals'
import { formatSectionWhen } from '@/features/homepage-sections/format'
import type { QuickNewsItem } from '@/features/quick-news/lib'
import type { TickerEntry } from '@/features/quick-news/ticker'
import { ShareButton } from '@/features/share-buttons/components/ShareButton'
import { toIsoString } from '@/lib/format'
import { relationDoc, type AnyDoc } from '@/lib/public'
import { articleTypeLabel } from '@/lib/seo/effective'
import { absoluteUrl, articleShortPath } from '@/lib/urls'
import { isLargeSideStory, largeMiddleIndex } from './columns'

/** Null when share buttons are switched off. */
type ShareBase = string | null

const SIDE_LARGE_SIZES = '(max-width: 699px) 100vw, (max-width: 1023px) 48vw, 290px'
const SIDE_ROW_SIZES = '130px'
const MIDDLE_LARGE_SIZES = '(max-width: 1023px) 100vw, 520px'
const MIDDLE_ROW_SIZES = '130px'

function StoryPicture({
  article,
  sizes,
  preferredSize,
  priority,
}: {
  article: AnyDoc
  sizes: string
  preferredSize: string
  priority?: boolean
}) {
  const { href, cover, isVideo } = articleCopy(article)
  if (!cover) return null
  return (
    <div className="top-story-media">
      <Link href={href} tabIndex={-1} aria-hidden="true">
        <MediaImage
          media={cover}
          preferredSize={preferredSize}
          sizes={sizes}
          priority={priority}
          cover
        />
      </Link>
      {isVideo ? (
        <span className="media-play media-play-row" aria-hidden="true">
          <PlayIcon />
        </span>
      ) : null}
    </div>
  )
}

function When({ value, timeZone }: { value: unknown; timeZone?: string }) {
  const iso = toIsoString(value)
  return iso ? <time dateTime={iso}>{formatSectionWhen(iso, timeZone)}</time> : null
}

function Share({
  article,
  base,
  tabIndex,
}: {
  article: AnyDoc
  base: ShareBase
  tabIndex?: number
}) {
  return base ? (
    <ShareButton
      url={absoluteUrl(articleShortPath(article.id), base)}
      title={articleCopy(article).title}
      tabIndex={tabIndex}
    />
  ) : null
}

/** «مقال رأي بقلم» line with the writer's picture. */
function OpinionByline({ article }: { article: AnyDoc }) {
  if (article.articleType !== 'opinion') return null
  const author = relationDoc(article.author)
  const name =
    (typeof author?.name === 'string' && author.name.trim()) ||
    (typeof article.authorName === 'string' ? article.authorName.trim() : '')
  if (!name) return null
  return (
    <p className="top-story-byline">
      <AuthorAvatar author={{ name, avatar: author?.avatar }} size="sm" />
      <span>
        مقال رأي بقلم: <bdi>{name}</bdi>
      </span>
    </p>
  )
}

/**
 * Larger card beside a side story while the mouse is over it. It repeats the
 * story, so keyboards and screen readers skip it.
 */
function StoryPreview({
  article,
  large,
  shareBase,
  timeZone,
}: {
  article: AnyDoc
  large: boolean
  shareBase: ShareBase
  timeZone?: string
}) {
  const { title, excerpt, href, cover } = articleCopy(article)
  const category = relationDoc(article.category)
  const label =
    articleTypeLabel(article.articleType) ??
    (typeof category?.title === 'string' ? category.title.trim() : '')
  return (
    <div className="top-preview" aria-hidden="true">
      <div className="top-preview-card">
        <Link href={href} tabIndex={-1} className="top-preview-link">
          {large && cover ? (
            <span className="top-preview-media">
              {/* Same size as the story's own picture, so nothing extra is downloaded. */}
              <MediaImage media={cover} preferredSize="medium" sizes={SIDE_LARGE_SIZES} cover />
            </span>
          ) : null}
          {label ? <span className="top-preview-label">{label}</span> : null}
          <span className="top-preview-title" dir="auto">
            {title}
          </span>
          {excerpt ? (
            <span className="top-preview-excerpt" dir="auto">
              {excerpt}
            </span>
          ) : null}
        </Link>
        <div className="top-story-meta">
          <When value={article.publishedAt} timeZone={timeZone} />
          <Share article={article} base={shareBase} tabIndex={-1} />
        </div>
      </div>
    </div>
  )
}

function SideColumn({
  articles,
  side,
  shareBase,
  timeZone,
}: {
  articles: AnyDoc[]
  side: 'first' | 'second'
  shareBase: ShareBase
  timeZone?: string
}) {
  if (articles.length === 0) return null
  return (
    <div className={`top-columns-side top-columns-${side}`}>
      {articles.map((article, index) => {
        const { title, href, cover } = articleCopy(article)
        if (!title) return null
        const large = Boolean(cover) && isLargeSideStory(index)
        return (
          <article
            key={String(article.id)}
            className={`top-story ${large ? 'top-story-large' : 'top-story-row'}`}
          >
            <StoryPicture
              article={article}
              sizes={large ? SIDE_LARGE_SIZES : SIDE_ROW_SIZES}
              preferredSize={large ? 'medium' : 'small'}
            />
            <div className="top-story-copy">
              <h3 className="top-story-title">
                <Link href={href} dir="auto">
                  {title}
                </Link>
              </h3>
              {large ? <OpinionByline article={article} /> : null}
            </div>
            <StoryPreview
              article={article}
              large={large}
              shareBase={shareBase}
              timeZone={timeZone}
            />
          </article>
        )
      })}
    </div>
  )
}

function BreakingFlag() {
  return <span className="top-story-flag">عاجل</span>
}

function HeadlineRow({
  item,
  highlighted,
  showTime,
  timeZone,
}: {
  item: QuickNewsItem
  highlighted: boolean
  showTime: boolean
  timeZone?: string
}) {
  const view = quickNewsMediaView(item)
  const label = view ? quickNewsMediaLabel(view) : ''
  return (
    <article className={`top-story top-story-row${highlighted ? ' is-highlighted' : ''}`}>
      {view ? (
        <div className="top-story-media">
          <QuickNewsMediaButton
            view={view}
            className="top-story-media-button"
            label={`${label}: ${item.title}`}
          >
            <QuickNewsThumb item={item} />
          </QuickNewsMediaButton>
        </div>
      ) : null}
      <div className="top-story-copy">
        <h3 className="top-story-title">
          {item.href ? (
            <Link href={item.href} dir="auto">
              {item.title}
            </Link>
          ) : (
            <span dir="auto">{item.title}</span>
          )}
        </h3>
        {item.breaking || (showTime && item.addedAt) ? (
          <div className="top-story-meta">
            {item.breaking ? <BreakingFlag /> : null}
            {showTime ? <When value={item.addedAt} timeZone={timeZone} /> : null}
          </div>
        ) : null}
      </div>
    </article>
  )
}

function MiddleArticle({
  article,
  large,
  breaking,
  highlighted,
  showTime,
  shareBase,
  timeZone,
}: {
  article: AnyDoc
  large: boolean
  breaking: boolean
  highlighted: boolean
  showTime: boolean
  shareBase: ShareBase
  timeZone?: string
}) {
  const { title, href } = articleCopy(article)
  if (!title) return null
  return (
    <article
      className={`top-story ${large ? 'top-story-large' : 'top-story-row'}${
        highlighted ? ' is-highlighted' : ''
      }`}
    >
      <StoryPicture
        article={article}
        sizes={large ? MIDDLE_LARGE_SIZES : MIDDLE_ROW_SIZES}
        preferredSize={large ? 'large' : 'small'}
      />
      <div className="top-story-copy">
        <h3 className="top-story-title">
          <Link href={href} dir="auto">
            {title}
          </Link>
        </h3>
        {breaking || showTime || shareBase ? (
          <div className="top-story-meta">
            {breaking ? <BreakingFlag /> : null}
            {showTime ? <When value={article.publishedAt} timeZone={timeZone} /> : null}
            <Share article={article} base={shareBase} />
          </div>
        ) : null}
      </div>
    </article>
  )
}

/**
 * Homepage top design: the main story with «على مدار الساعة» under it in a wide
 * middle column, and large and small stories in a narrow column on each side.
 * The middle comes first in the page, so it is also first on phones.
 */
export function HomepageTopThreeColumns({
  main,
  entries,
  title,
  showTime,
  highlightBreaking,
  first,
  second,
  shareBase,
  timeZone,
}: {
  main: AnyDoc
  entries: Array<TickerEntry<AnyDoc>>
  /** «على مدار الساعة»; null when the box is off and the rows are plain news. */
  title: string | null
  showTime: boolean
  highlightBreaking: boolean
  /** Right column. */
  first: AnyDoc[]
  /** Left column. */
  second: AnyDoc[]
  shareBase: ShareBase
  timeZone?: string
}) {
  const lead = articleCopy(main)
  const largeIndex = largeMiddleIndex(
    entries.map((entry) => entry.kind === 'article' && Boolean(articleCopy(entry.article).cover)),
  )
  // The newest breaking row, whichever order the list uses.
  const highlightIndex = highlightBreaking ? entries.findIndex((entry) => entry.breaking) : -1

  const rows = entries.map((entry, index) =>
    entry.kind === 'headline' ? (
      <HeadlineRow
        key={entry.item.id}
        item={entry.item}
        highlighted={index === highlightIndex}
        showTime={showTime}
        timeZone={timeZone}
      />
    ) : (
      <MiddleArticle
        key={String(entry.article.id)}
        article={entry.article}
        large={index === largeIndex}
        breaking={entry.breaking}
        highlighted={index === highlightIndex}
        showTime={showTime}
        shareBase={shareBase}
        timeZone={timeZone}
      />
    ),
  )

  return (
    <section
      className={`top-columns${first.length > 0 ? '' : ' top-columns-single'}`}
      aria-label="أبرز الأخبار"
      data-home-top-layout="threeColumns"
    >
      <div className="top-columns-middle">
        <article className="top-story top-story-large top-story-lead">
          <StoryPicture
            article={main}
            sizes={MIDDLE_LARGE_SIZES}
            preferredSize="large"
            priority
          />
          <div className="top-story-copy">
            <h2 className="top-story-title">
              <Link href={lead.href} dir="auto">
                {lead.title}
              </Link>
            </h2>
          </div>
        </article>
        {rows.length > 0 ? (
          title ? (
            <section className="top-clock" aria-labelledby="top-clock-heading">
              <h2 id="top-clock-heading" className="top-clock-title">
                {title}
              </h2>
              <div className="top-clock-list">{rows}</div>
            </section>
          ) : (
            <div className="top-clock-list">{rows}</div>
          )
        ) : null}
      </div>
      <SideColumn articles={first} side="first" shareBase={shareBase} timeZone={timeZone} />
      <SideColumn articles={second} side="second" shareBase={shareBase} timeZone={timeZone} />
    </section>
  )
}
