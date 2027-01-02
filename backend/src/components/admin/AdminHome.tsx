import { Link } from '@payloadcms/ui'
import {
  ChevronLeft,
  CirclePlay,
  FilePenLine,
  Image as ImageIcon,
  ImageOff,
  Mail,
  Palette,
  Plus,
  Radio,
} from 'lucide-react'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { getUserRole } from '@/access'
import { formatDateTime } from '@/lib/format'
import { articleListHref } from './article-links'
import { SETTINGS_HREF } from './settings-links'
import { getAdminSiteBrand } from './site-brand.server'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** The things people open the admin to add. */
const CREATE_LINKS = [
  { href: '/admin/collections/articles/create', label: 'مقال جديد', icon: Plus, primary: true },
  { href: '/admin/globals/breaking-news', label: 'خبر عاجل', icon: Radio },
  { href: '/admin/collections/stories/create', label: 'قصة', icon: CirclePlay },
  { href: '/admin/collections/media/create', label: 'صورة', icon: ImageIcon },
]

type ArticleSummary = {
  id?: unknown
  title?: unknown
  _status?: unknown
  updatedAt?: unknown
  category?: unknown
  coverImage?: unknown
}

function textValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function categoryTitle(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  return textValue((value as { title?: unknown }).title)
}

function coverThumbnail(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const media = value as { url?: unknown; sizes?: { thumbnail?: { url?: unknown } } }
  return textValue(media.sizes?.thumbnail?.url) || textValue(media.url) || null
}

export async function AdminHome({ payload, user, initPageResult }: AdminViewServerProps) {
  const role = getUserRole(user)
  if (role !== 'admin') {
    redirect(role === 'author' ? '/admin/collections/articles' : '/admin/login')
  }

  const req = initPageResult?.req
  const brand = await getAdminSiteBrand(payload)
  const name = textValue(user?.name) || 'مدير التحرير'

  const [published, drafts, messages, recentResult] = await Promise.all([
    payload.count({
      collection: 'articles',
      where: { _status: { equals: 'published' } },
      overrideAccess: true,
      req,
    }),
    payload.count({
      collection: 'articles',
      where: { _status: { equals: 'draft' } },
      overrideAccess: true,
      req,
    }),
    payload.count({
      collection: 'form-submissions',
      where: { createdAt: { greater_than: new Date(Date.now() - WEEK_MS).toISOString() } },
      overrideAccess: true,
      req,
    }),
    payload.find({
      collection: 'articles',
      sort: '-updatedAt',
      limit: 6,
      depth: 1,
      overrideAccess: true,
      req,
    }),
  ])

  const recentArticles = (recentResult.docs as ArticleSummary[]).filter(
    (article) => typeof article.id === 'string' || typeof article.id === 'number',
  )
  const overview = [
    {
      href: articleListHref('draft'),
      label: 'مسودات لم تُنشر',
      value: drafts.totalDocs,
      icon: FilePenLine,
    },
    {
      href: '/admin/collections/form-submissions',
      label: 'رسائل هذا الأسبوع',
      value: messages.totalDocs,
      icon: Mail,
    },
  ]
  const shortcuts = [
    { href: '/admin/globals/homepage', label: 'رتّب الصفحة الرئيسية' },
    { href: '/admin/globals/design-settings', label: 'غيّر الألوان والخطوط' },
    { href: '/admin/collections/campaigns', label: 'أضف إعلانًا' },
    { href: '/admin/collections/users', label: 'أضف كاتبًا إلى الفريق' },
    { href: SETTINGS_HREF, label: 'كل الإعدادات' },
  ]

  return (
    <main className="cp-dashboard">
      <header className="cp-dashboard__header">
        <h1>أهلًا، {name}</h1>
        <p>
          {published.totalDocs > 0
            ? `المقالات المنشورة في ${brand.name}: ${published.totalDocs}`
            : `لم يُنشر أي مقال في ${brand.name} بعد.`}
        </p>
      </header>

      <nav className="cp-create" aria-label="إضافة محتوى">
        {CREATE_LINKS.map(({ href, label, icon: Icon, primary }) => (
          <Link
            key={href}
            href={href}
            className={`cp-create__tile${primary ? ' cp-create__tile--primary' : ''}`}
            prefetch={false}
          >
            <Icon size={24} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <div className="cp-dashboard__columns">
        <section className="cp-panel" aria-labelledby="cp-recent-title">
          <header className="cp-panel__header">
            <h2 id="cp-recent-title">آخر المقالات</h2>
            <Link href={articleListHref()} className="cp-panel__more" prefetch={false}>
              عرض الكل
            </Link>
          </header>

          {recentArticles.length > 0 ? (
            <ul className="cp-recent">
              {recentArticles.map((article) => {
                const isPublished = article._status === 'published'
                const cover = coverThumbnail(article.coverImage)
                const meta = [
                  categoryTitle(article.category),
                  article.updatedAt ? formatDateTime(article.updatedAt) : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <li key={String(article.id)}>
                    <Link
                      href={`/admin/collections/articles/${article.id}`}
                      className="cp-article"
                      prefetch={false}
                    >
                      <span className="cp-article__photo" aria-hidden="true">
                        {cover ? (
                          <img src={cover} alt="" loading="lazy" decoding="async" />
                        ) : (
                          <ImageOff size={20} strokeWidth={1.7} />
                        )}
                      </span>
                      <span className="cp-article__copy">
                        <strong>{textValue(article.title) || 'مقال بلا عنوان'}</strong>
                        <span className="cp-article__meta">
                          <span
                            className={`cp-badge cp-badge--${isPublished ? 'success' : 'warning'}`}
                          >
                            {isPublished ? 'منشور' : 'مسودة'}
                          </span>
                          <span>{meta}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="cp-panel__empty">لا توجد مقالات بعد. ابدأ بزر «مقال جديد».</p>
          )}
        </section>

        <div className="cp-dashboard__side">
          <nav className="cp-overview" aria-label="بانتظارك">
            {overview.map(({ href, label, value, icon: Icon }) => (
              <Link key={href} href={href} className="cp-overview__card" prefetch={false}>
                <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
                <strong>{value}</strong>
                <span>{label}</span>
              </Link>
            ))}
          </nav>

          <section className="cp-panel" aria-labelledby="cp-shortcuts-title">
            <header className="cp-panel__header">
              <h2 id="cp-shortcuts-title">ماذا تريد أن تفعل؟</h2>
              <Palette size={18} strokeWidth={1.9} aria-hidden="true" />
            </header>
            <ul className="cp-shortcuts">
              {shortcuts.map((shortcut) => (
                <li key={shortcut.href}>
                  <Link href={shortcut.href} className="cp-shortcut" prefetch={false}>
                    <span>{shortcut.label}</span>
                    <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  )
}
