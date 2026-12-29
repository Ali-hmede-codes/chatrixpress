import { ChevronLeft, House, ImageOff, Megaphone, Palette, Plus, Radio, Settings2 } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { getUserRole } from '@/access'
import { formatDateTime } from '@/lib/format'
import { articleListHref } from './article-links'
import { getAdminSiteBrand } from './site-brand.server'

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

  const [allCount, publishedCount, draftCount, mediaCount, recentResult] = await Promise.all([
    payload.count({ collection: 'articles', overrideAccess: true, req }),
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
    payload.count({ collection: 'media', overrideAccess: true, req }),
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
  const stats = [
    { label: 'كل المقالات', value: allCount.totalDocs, href: articleListHref() },
    { label: 'منشورة', value: publishedCount.totalDocs, href: articleListHref('published') },
    { label: 'مسودات', value: draftCount.totalDocs, href: articleListHref('draft') },
    { label: 'الصور', value: mediaCount.totalDocs, href: '/admin/collections/media' },
  ]
  const shortcuts = [
    {
      href: '/admin/globals/breaking-news',
      label: 'الأخبار العاجلة',
      description: 'أضف عنوانًا عاجلًا يختفي بعد 24 ساعة',
      icon: Radio,
    },
    {
      href: '/admin/globals/homepage',
      label: 'الصفحة الرئيسية',
      description: 'ترتيب الأقسام وتصميمها',
      icon: House,
    },
    {
      href: '/admin/collections/campaigns',
      label: 'الإعلانات',
      description: 'أضف إعلانًا بصورة ورابط وتاريخ انتهاء',
      icon: Megaphone,
    },
    {
      href: '/admin/globals/design-settings',
      label: 'إعدادات التصميم',
      description: 'الألوان والخطوط وشكل الموقع',
      icon: Palette,
    },
    {
      href: '/admin/globals/site-settings',
      label: 'إعدادات الموقع',
      description: 'الاسم والشعار ومعلومات التواصل',
      icon: Settings2,
    },
  ]

  return (
    <main className="cp-dashboard">
      <header className="cp-dashboard__header">
        <div>
          <h1>أهلًا، {name}</h1>
          <p>هذا ملخص {brand.name} اليوم.</p>
        </div>
        <Link href="/admin/collections/articles/create" className="cp-button cp-button--primary">
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>مقال جديد</span>
        </Link>
      </header>

      <nav className="cp-stats" aria-label="ملخص المحتوى">
        {stats.map((stat) => (
          <Link className="cp-stat" href={stat.href} key={stat.label} prefetch={false}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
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
                const published = article._status === 'published'
                const category = categoryTitle(article.category)
                const cover = coverThumbnail(article.coverImage)
                const meta = [category, article.updatedAt ? formatDateTime(article.updatedAt) : '']
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <li key={String(article.id)}>
                    <Link
                      href={`/admin/collections/articles/${article.id}`}
                      className="cp-recent__row"
                      prefetch={false}
                    >
                      <span className="cp-recent__thumb" aria-hidden="true">
                        {cover ? (
                          <img src={cover} alt="" loading="lazy" decoding="async" />
                        ) : (
                          <ImageOff size={17} strokeWidth={1.8} />
                        )}
                      </span>
                      <span className="cp-recent__copy">
                        <strong>{textValue(article.title) || 'بدون عنوان'}</strong>
                        {meta ? <small>{meta}</small> : null}
                      </span>
                      <span
                        className={`cp-badge ${
                          published ? 'cp-badge--success' : 'cp-badge--warning'
                        }`}
                      >
                        {published ? 'منشور' : 'مسودة'}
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

        <section className="cp-panel" aria-labelledby="cp-shortcuts-title">
          <header className="cp-panel__header">
            <h2 id="cp-shortcuts-title">اختصارات</h2>
          </header>
          <ul className="cp-shortcuts">
            {shortcuts.map((shortcut) => {
              const Icon = shortcut.icon
              return (
                <li key={shortcut.href}>
                  <Link href={shortcut.href} className="cp-shortcut" prefetch={false}>
                    <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                    <span className="cp-shortcut__copy">
                      <strong>{shortcut.label}</strong>
                      <small>{shortcut.description}</small>
                    </span>
                    <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </main>
  )
}
