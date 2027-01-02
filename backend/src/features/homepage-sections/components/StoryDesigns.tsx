import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import { AuthorAvatar } from '@/components/AuthorAvatar'
import { ArrowLeftIcon, PlayIcon } from '@/components/icons'
import { MediaImage } from '@/components/MediaImage'
import { ReadingTime } from '@/features/reading-time/components/ReadingTime'
import { ShareButton } from '@/features/share-buttons/components/ShareButton'
import { TrendingRow } from '@/features/trending/components/TrendingList'
import { findStaffBylines } from '@/lib/authors'
import { getFeatureFlags } from '@/lib/flags.server'
import { getSiteContext, relationId, type AnyDoc } from '@/lib/public'
import { absoluteUrl, articleShortPath } from '@/lib/urls'
import { articleCopy, MediaCard, MediaRow } from './ArticleVisuals'
import { CardSlider } from './CardSlider'
import { SectionMeta } from './SectionMeta'
import type { HomepageSectionData } from './types'

/**
 * Designs built from one open story (picture beside its text) and a quiet group
 * of smaller ones (ADR-0042). The colours of the dark and tinted bands come
 * from the section's own class; see globals.css.
 */

type DesignProps = { section: HomepageSectionData; timeZone?: string }

const STORY_SIZES = '(max-width: 767px) 100vw, (max-width: 1200px) 50vw, 620px'
const CARD_SIZES = '(max-width: 639px) 70vw, (max-width: 1023px) 45vw, 290px'

type Writer = { name: string; avatar: AnyDoc | null; about: string; href: string | null }

/** The writer of each article by article id; articles without a name are left out. */
async function findWriters(articles: AnyDoc[]): Promise<Map<string, Writer>> {
  const ids = articles.map((article) => relationId(article.author)).filter((id) => id !== null)
  const staff = await findStaffBylines(ids)
  const writers = new Map<string, Writer>()
  for (const article of articles) {
    const person = staff.get(String(relationId(article.author)))
    const name =
      person?.name || (typeof article.authorName === 'string' ? article.authorName.trim() : '')
    if (!name) continue
    writers.set(String(article.id), {
      name,
      avatar: person?.avatar ?? null,
      about: person?.bio || person?.jobTitle || '',
      href: person?.href ?? null,
    })
  }
  return writers
}

function WriterName({ name, href }: Writer) {
  return href ? (
    <Link href={href} className="writer-name">
      <bdi>{name}</bdi>
    </Link>
  ) : (
    <bdi className="writer-name">{name}</bdi>
  )
}

/** Large picture with the title, summary and a button beside it. */
function OpenStory({
  article,
  section,
  timeZone,
  about,
  share,
}: DesignProps & {
  article: AnyDoc
  /** Extra lines under the summary. */
  about?: ReactNode
  /** Opposite the button. */
  share?: ReactNode
}) {
  const { title, excerpt, href, cover, isVideo } = articleCopy(article)
  if (!title) return null
  return (
    <article className="open-story">
      <div className="open-story-media">
        <Link href={href} tabIndex={-1} aria-hidden="true">
          <MediaImage media={cover} preferredSize="large" sizes={STORY_SIZES} cover />
        </Link>
        {isVideo ? (
          <span className="media-play media-play-overlay" aria-hidden="true">
            <PlayIcon />
          </span>
        ) : null}
      </div>
      <div className="open-story-copy">
        <SectionMeta
          article={article}
          fallbackCategoryTitle={section.category.title}
          timeZone={timeZone}
        />
        <h3 className="open-story-title">
          <Link href={href} dir="auto">
            {title}
          </Link>
        </h3>
        {excerpt ? (
          <p className="open-story-excerpt" dir="auto">
            {excerpt}
          </p>
        ) : null}
        {about}
        <div className="open-story-actions">
          <Link
            href={href}
            className="open-story-button"
            aria-label={`${isVideo ? 'شاهد الفيديو' : 'اقرأ المقال'}: ${title}`}
          >
            <span>{isVideo ? 'شاهد الفيديو' : 'اقرأ المقال'}</span>
            <ArrowLeftIcon />
          </Link>
          {share}
        </div>
      </div>
    </article>
  )
}

function Cards({
  articles,
  section,
  timeZone,
  className = 'story-cards',
  preferredSize,
}: DesignProps & { articles: AnyDoc[]; className?: string; preferredSize?: string }) {
  if (articles.length === 0) return null
  return (
    <div className={className}>
      {articles.map((article) => (
        <MediaCard
          key={String(article.id)}
          article={article}
          fallbackCategoryTitle={section.category.title}
          timeZone={timeZone}
          sizes={CARD_SIZES}
          preferredSize={preferredSize}
        />
      ))}
    </div>
  )
}

function Slider({ articles, section, timeZone }: DesignProps & { articles: AnyDoc[] }) {
  if (articles.length === 0) return null
  return (
    <CardSlider label={section.category.title}>
      {articles.map((article) => (
        <li key={String(article.id)}>
          <MediaCard
            article={article}
            fallbackCategoryTitle={section.category.title}
            timeZone={timeZone}
            sizes={CARD_SIZES}
          />
        </li>
      ))}
    </CardSlider>
  )
}

/** One open story and four cards. Also «ملف خاص», whose title is a banner. */
export function StoryCardsSection(props: DesignProps) {
  const [story, ...rest] = props.section.articles
  return (
    <div className="story-design">
      {story ? <OpenStory {...props} article={story} /> : null}
      <Cards {...props} articles={rest.slice(0, 4)} />
    </div>
  )
}

/** One open story and a row of cards that slides. Also the dark video design. */
export function StorySliderSection(props: DesignProps) {
  const [story, ...rest] = props.section.articles
  return (
    <div className="story-design">
      {story ? <OpenStory {...props} article={story} /> : null}
      <Slider {...props} articles={rest} />
    </div>
  )
}

/** Only the row of cards that slides. */
export function CardSliderSection(props: DesignProps) {
  return <Slider {...props} articles={props.section.articles} />
}

/** Dark band with an open story and four tall pictures. */
export function LongReadsSection(props: DesignProps) {
  const [story, ...rest] = props.section.articles
  return (
    <div className="story-design">
      {story ? <OpenStory {...props} article={story} /> : null}
      <Cards
        {...props}
        articles={rest.slice(0, 4)}
        className="story-cards story-cards-tall"
        preferredSize="large"
      />
    </div>
  )
}

/** Tinted band with an open story and three small ones in a row. */
export function StoryRowsSection(props: DesignProps) {
  const [story, ...rest] = props.section.articles
  const rows = rest.slice(0, 3)
  return (
    <div className="story-design">
      {story ? <OpenStory {...props} article={story} /> : null}
      {rows.length > 0 ? (
        <div className="story-thirds">
          {rows.map((article) => (
            <MediaRow
              key={String(article.id)}
              article={article}
              fallbackCategoryTitle={props.section.category.title}
              timeZone={props.timeZone}
              sizes="140px"
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** An open story with its writer, then three stories led by their writers' faces. */
export async function OpinionSection(props: DesignProps) {
  const [story, ...rest] = props.section.articles
  if (!story) return null
  const others = rest.slice(0, 3)
  const [writers, flags, site] = await Promise.all([
    findWriters([story, ...others]),
    getFeatureFlags(),
    getSiteContext(),
  ])
  const writer = writers.get(String(story.id))
  return (
    <div className="story-design">
      <OpenStory
        {...props}
        article={story}
        about={
          <>
            {flags.readingTime ? (
              <p className="open-story-time">
                <ReadingTime content={story.content} />
              </p>
            ) : null}
            {writer ? (
              <div className="open-story-writer">
                <AuthorAvatar author={writer} size="md" />
                <div>
                  <span className="open-story-by">
                    {/* Only an article marked as opinion is called one. */}
                    {story.articleType === 'opinion' ? 'رأي ' : 'بقلم '}
                    <WriterName {...writer} />
                  </span>
                  {writer.about ? <p dir="auto">{writer.about}</p> : null}
                </div>
              </div>
            ) : null}
          </>
        }
        share={
          flags.shareButtons ? (
            <ShareButton
              url={absoluteUrl(articleShortPath(story.id), site.baseUrl)}
              title={articleCopy(story).title}
            />
          ) : null
        }
      />
      {others.length > 0 ? (
        <div className="writer-stories">
          {others.map((article) => {
            const { title, href } = articleCopy(article)
            const by = writers.get(String(article.id))
            if (!title) return null
            return (
              <article key={String(article.id)} className="writer-story">
                {by ? <AuthorAvatar author={by} size="md" /> : null}
                <div>
                  <h3 className="media-row-title">
                    <Link href={href} dir="auto">
                      {title}
                    </Link>
                  </h3>
                  {by ? (
                    <p className="writer-story-by">
                      {article.articleType === 'opinion' ? 'مقال رأي بقلم ' : 'بقلم '}
                      <WriterName {...by} />
                    </p>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

/** Numbered stories in two columns: the first half on the right. */
export function NumberedListSection({ section, timeZone }: DesignProps) {
  const { articles } = section
  return (
    <ol
      className="trending-rows numbered-list"
      style={{ '--rows': Math.ceil(articles.length / 2) } as CSSProperties}
    >
      {articles.map((article, index) => (
        <TrendingRow
          key={String(article.id)}
          article={article}
          rank={index + 1}
          timeZone={timeZone}
        />
      ))}
    </ol>
  )
}

/** Three columns of cards with a thin rule between them. */
export function NewsGridSection(props: DesignProps) {
  return (
    <Cards
      {...props}
      articles={props.section.articles}
      className="news-grid"
      preferredSize="medium"
    />
  )
}
