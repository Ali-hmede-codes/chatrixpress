import {
  ArrowLeft,
  FileText,
  House,
  Image,
  Palette,
  PenLine,
  Radio,
  Send,
  Settings2,
} from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { getUserRole } from '@/access'
import { formatDateTime } from '@/lib/format'
import { getAdminSiteBrand } from './site-brand.server'

type ArticleSummary = {
  id?: unknown
  title?: unknown
  _status?: unknown
  updatedAt?: unknown
  category?: unknown
}

function textValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function categoryTitle(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  return textValue((value as { title?: unknown }).title)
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
      limit: 5,
      depth: 1,
      overrideAccess: true,
      req,
    }),
  ])

  const recentArticles = recentResult.docs as ArticleSummary[]
  const stats = [
    { label: 'كل المقالات', value: allCount.totalDocs, icon: FileText, tone: 'primary' },
    { label: 'منشورة', value: publishedCount.totalDocs, icon: Send, tone: 'success' },
    { label: 'مسودات', value: draftCount.totalDocs, icon: PenLine, tone: 'muted' },
    { label: 'الوسائط', value: mediaCount.totalDocs, icon: Image, tone: 'accent' },
  ]
  const shortcuts = [
    {
      href: '/admin/globals/homepage',
      label: 'الصفحة الرئيسية',
      description: 'تنسيق الأقسام وأخبار الصفحة الأولى',
      icon: House,
    },
    {
      href: '/admin/globals/breaking-news',
      label: 'الأخبار العاجلة',
      description: 'عناوين عاجلة تختفي تلقائيًا بعد 24 ساعة',
      icon: Radio,
    },
    {
      href: '/admin/globals/site-settings',
      label: 'إعدادات الموقع',
      description: 'الاسم والهوية ومعلومات الموقع',
      icon: Settings2,
    },
    {
      href: '/admin/globals/design-settings',
      label: 'إعدادات التصميم',
      description: 'الألوان والخطوط وشكل الموقع',
      icon: Palette,
    },
  ]

  return (
    <main className="cp-dashboard">
      <section className="cp-dashboard__hero" aria-labelledby="cp-dashboard-title">
        <div className="cp-dashboard__hero-copy">
          <p className="cp-dashboard__eyebrow">{brand.name}</p>
          <h1 id="cp-dashboard-title">أهلًا، {name}</h1>
          <p className="cp-dashboard__lead">
            اكتب مقالًا جديدًا، أو تابع أحدث المقالات من مكان واحد. أما الرابط والكاتب والتاريخ
            وSEO فتُضبط تلقائيًا.
          </p>
        </div>
        <div className="cp-dashboard__hero-actions">
          <Link
            href="/admin/collections/articles/create"
            className="cp-button cp-button--primary"
          >
            <PenLine size={18} strokeWidth={2} aria-hidden="true" />
            <span>مقال جديد</span>
          </Link>
          <Link href="/admin/collections/articles" className="cp-button">
            <FileText size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>كل المقالات</span>
          </Link>
        </div>
      </section>

      <section className="cp-stats" aria-label="ملخص المحتوى">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <article className={`cp-stat cp-stat--${stat.tone}`} key={stat.label}>
              <span className="cp-stat__icon" aria-hidden="true">
                <Icon size={21} strokeWidth={1.9} />
              </span>
              <span className="cp-stat__copy">
                <strong>{stat.value}</strong>
                <small>{stat.label}</small>
              </span>
            </article>
          )
        })}
      </section>

      <div className="cp-dashboard__columns">
        <section className="cp-panel cp-panel--recent" aria-labelledby="cp-recent-title">
          <header className="cp-panel__header">
            <div>
              <p className="cp-panel__eyebrow">التحرير</p>
              <h2 id="cp-recent-title">آخر المقالات</h2>
            </div>
            <Link href="/admin/collections/articles" className="cp-panel__more">
              <span>عرض الكل</span>
              <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </header>

          {recentArticles.length > 0 ? (
            <ul className="cp-recent-list">
              {recentArticles.map((article) => {
                const title = textValue(article.title) || 'بدون عنوان'
                const published = article._status === 'published'
                const category = categoryTitle(article.category)
                const id = article.id
                if (typeof id !== 'string' && typeof id !== 'number') return null
                return (
                  <li className="cp-recent-row" key={String(id)}>
                    <div className="cp-recent-row__main">
                      <Link
                        href={`/admin/collections/articles/${id}`}
                        className="cp-recent-row__title"
                      >
                        {title}
                      </Link>
                      <div className="cp-recent-row__meta">
                        {category ? <span>{category}</span> : null}
                        {article.updatedAt ? (
                          <span>آخر تحديث {formatDateTime(article.updatedAt)}</span>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={`cp-status ${
                        published ? 'cp-status--published' : 'cp-status--draft'
                      }`}
                    >
                      {published ? 'منشور' : 'مسودة'}
                    </span>
                    <Link
                      href={`/admin/collections/articles/${id}`}
                      className="cp-recent-row__edit"
                      aria-label={`تعديل ${title}`}
                    >
                      تعديل
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="cp-panel__empty">
              <p>لا توجد مقالات بعد. ابدأ بأول مقال.</p>
              <Link
                href="/admin/collections/articles/create"
                className="cp-button cp-button--primary"
              >
                <PenLine size={18} strokeWidth={2} aria-hidden="true" />
                <span>مقال جديد</span>
              </Link>
            </div>
          )}
        </section>

        <aside className="cp-panel cp-panel--shortcuts" aria-labelledby="cp-shortcuts-title">
          <header className="cp-panel__header">
            <div>
              <p className="cp-panel__eyebrow">إدارة سريعة</p>
              <h2 id="cp-shortcuts-title">اختصارات</h2>
            </div>
          </header>
          <div className="cp-shortcut-list">
            {shortcuts.map((shortcut) => {
              const Icon = shortcut.icon
              return (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className="cp-shortcut"
                >
                  <span className="cp-shortcut__icon" aria-hidden="true">
                    <Icon size={19} strokeWidth={1.9} />
                  </span>
                  <span className="cp-shortcut__copy">
                    <strong>{shortcut.label}</strong>
                    <small>{shortcut.description}</small>
                  </span>
                  <ArrowLeft
                    size={16}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className="cp-shortcut__arrow"
                  />
                </Link>
              )
            })}
          </div>
        </aside>
      </div>
    </main>
  )
}
