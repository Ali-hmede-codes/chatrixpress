import path from 'path'
import { fileURLToPath } from 'url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import {
  BlocksFeature,
  FixedToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import { ar } from '@payloadcms/translations/languages/ar'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { isAdminUser } from './access'
import { adminBrand } from './components/admin/brand'
import { Articles } from './collections/Articles'
import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Users } from './collections/Users'
import { CampaignImages } from './features/ads/collections/CampaignImages'
import { Campaigns } from './features/ads/collections/Campaigns'
import { Videos } from './features/article-video/collections/Videos'
import { Stories } from './features/stories/collections'
import { Tags } from './features/tags/collections/Tags'
import { getHashtags, resolveHashtags } from './features/tags/endpoints/hashtags'
import { videoEmbedBlock } from './features/article-video/videoEmbedBlock'
import {
  deleteBreakingNewsItem,
  quickAddBreakingNews,
  updateBreakingNewsItem,
} from './features/quick-news/endpoint'
import { pruneExpiredBreakingNews } from './features/quick-news/cleanup'
import { buildScheduledNewsBrief, NEWS_BRIEF_TASK } from './features/news-brief/build'
import { NewsBriefs } from './features/news-brief/collections'
import { WebhookDeliveries, Webhooks } from './features/webhooks/collections'
import {
  deliverWebhook,
  pruneWebhookDeliveries,
  WEBHOOK_MAX_ATTEMPTS,
  WEBHOOK_RETRY_DELAY_MS,
} from './features/webhooks/deliver'
import { WEBHOOK_QUEUE, WEBHOOK_TASK } from './features/webhooks/queue'
import { DesignSettings } from './globals/DesignSettings'
import { FeatureFlags } from './globals/FeatureFlags'
import { Footer } from './globals/Footer'
import { Header } from './globals/Header'
import { Homepage } from './globals/Homepage'
import { BreakingNewsSettings } from './globals/BreakingNewsSettings'
import { Monetization } from './globals/Monetization'
import { NewsBrief } from './globals/NewsBrief'
import { SiteSettings } from './globals/SiteSettings'
import { SITE_MANIFEST_PATH, siteIcons } from './lib/site-icons'
import { plugins } from './plugins'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const serverURL = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '')

const secret = process.env.PAYLOAD_SECRET
if (!secret && process.env.NODE_ENV === 'production') {
  throw new Error('PAYLOAD_SECRET is required in production')
}

export default buildConfig({
  admin: {
    user: Users.slug,
    theme: 'light',
    avatar: 'default',
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      graphics: {
        Logo: {
          path: '@/components/admin/AdminBranding',
          exportName: 'AdminLogo',
        },
        Icon: {
          path: '@/components/admin/AdminBranding',
          exportName: 'AdminIcon',
        },
      },
      Nav: {
        path: '@/components/admin/AdminNav',
        exportName: 'AdminNav',
      },
      views: {
        dashboard: {
          Component: {
            path: '@/components/admin/AdminHome',
            exportName: 'AdminHome',
          },
        },
        settings: {
          path: '/settings',
          exact: true,
          Component: {
            path: '@/components/admin/SettingsHome',
            exportName: 'SettingsHome',
          },
          meta: { title: 'كل الإعدادات' },
        },
      },
    },
    meta: {
      titleSuffix: `- ${adminBrand.name}`,
      manifest: SITE_MANIFEST_PATH,
      icons: siteIcons,
    },
  },
  collections: [
    Users,
    Media,
    Videos,
    Categories,
    Tags,
    Articles,
    Stories,
    Pages,
    Campaigns,
    CampaignImages,
    Webhooks,
    WebhookDeliveries,
    NewsBriefs,
  ],
  globals: [
    Homepage,
    BreakingNewsSettings,
    NewsBrief,
    Header,
    Footer,
    SiteSettings,
    DesignSettings,
    FeatureFlags,
    Monetization,
  ],
  plugins,
  endpoints: [
    { path: '/hashtags', method: 'get', handler: getHashtags },
    { path: '/hashtags', method: 'post', handler: resolveHashtags },
    { path: '/breaking-news/quick-add', method: 'post', handler: quickAddBreakingNews },
    { path: '/breaking-news/quick-update', method: 'post', handler: updateBreakingNewsItem },
    { path: '/breaking-news/quick-delete', method: 'post', handler: deleteBreakingNewsItem },
  ],
  editor: lexicalEditor({
    admin: {
      placeholder: 'ابدأ بكتابة الخبر، أو اكتب / لإدراج عنوان أو قائمة أو صورة أو فيديو.',
    },
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      FixedToolbarFeature(),
      BlocksFeature({ blocks: [videoEmbedBlock] }),
    ],
  }),
  secret: secret || 'local-dev-placeholder-secret',
  // Payload 3.97: cookiePrefix is a top-level config option (not auth.cookiePrefix).
  cookiePrefix: 'chatrixpress',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
    push: process.env.NODE_ENV !== 'production',
  }),
  sharp,
  // Payload auto-adds the built-in `schedulePublish` task because Articles and
  // Pages enable drafts.schedulePublish. The single app process must run that
  // task (docs/02); the HTTP runner endpoint stays admin-only.
  jobs: {
    access: {
      run: ({ req }) => isAdminUser(req.user),
    },
    autoRun: [
      { cron: '* * * * *', queue: 'default' },
      // Breaking news cannot wait a minute; idle runs are one small query.
      { cron: '*/5 * * * * *', queue: WEBHOOK_QUEUE, limit: 20, disableScheduling: true },
    ],
    tasks: [
      {
        slug: 'pruneExpiredBreakingNews',
        label: 'حذف الأخبار العاجلة المنتهية',
        retries: 2,
        schedule: [{ cron: '0 */5 * * * *', queue: 'default' }],
        outputSchema: [
          {
            name: 'removed',
            type: 'number',
            label: 'عدد الأخبار المحذوفة',
          },
        ],
        handler: pruneExpiredBreakingNews,
      },
      {
        slug: NEWS_BRIEF_TASK,
        label: 'إعداد موجز الأخبار',
        retries: 2,
        schedule: [{ cron: '0 */5 * * * *', queue: 'default' }],
        outputSchema: [{ name: 'result', type: 'text' }],
        handler: buildScheduledNewsBrief,
      },
      {
        slug: WEBHOOK_TASK,
        label: 'إرسال خبر إلى نظام خارجي',
        retries: {
          attempts: WEBHOOK_MAX_ATTEMPTS - 1,
          backoff: { type: 'exponential', delay: WEBHOOK_RETRY_DELAY_MS },
        },
        inputSchema: [{ name: 'deliveryId', type: 'number', required: true }],
        outputSchema: [{ name: 'result', type: 'text' }],
        handler: deliverWebhook,
      },
      {
        slug: 'pruneWebhookDeliveries',
        label: 'حذف سجل الإرسال القديم',
        retries: 2,
        schedule: [{ cron: '0 20 3 * * *', queue: 'default' }],
        handler: pruneWebhookDeliveries,
      },
    ],
  },
  i18n: {
    supportedLanguages: { ar },
    fallbackLanguage: 'ar',
    // Payload's Arabic pack misspells "create new" and words statuses as verbs.
    translations: {
      ar: {
        general: {
          createNew: 'إضافة',
          creating: 'إضافة',
          filters: 'تصفية',
          searchBy: 'ابحث في {{label}}',
          dashboard: 'لوحة التحكم',
        },
        fields: { chooseFromExisting: 'اختر من المكتبة' },
        version: {
          draft: 'مسودة',
          published: 'منشور',
          publishChanges: 'نشر',
          saveDraft: 'حفظ كمسودة',
        },
      },
    },
  },
  graphQL: {
    disable: true,
  },
  telemetry: false,
  cors: [serverURL],
  csrf: [serverURL],
  serverURL,
})
