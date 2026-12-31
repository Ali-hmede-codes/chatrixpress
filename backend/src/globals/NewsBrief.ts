import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import { getBriefStatus, refreshBrief, removeBriefItem } from '../features/news-brief/endpoints'
import {
  BRIEF_ITEMS_DEFAULT,
  BRIEF_ITEMS_MAX,
  BRIEF_ITEMS_MIN,
  BRIEF_POSITION_OPTIONS,
} from '../features/news-brief/lib/brief'
import { isUsableWord } from '../features/news-brief/lib/match'
import {
  BRIEF_INTERVAL_DEFAULT,
  BRIEF_INTERVAL_OPTIONS,
} from '../features/news-brief/lib/schedule'
import { purgeUrls } from '../lib/cloudflare'

const MAX_WORDS = 50
const MAX_WORD_LENGTH = 60

const purgeHomepage: GlobalAfterChangeHook = async ({ doc }) => {
  await purgeUrls(['/'])
  return doc
}

/** Settings of the automatic news brief (ADR-0038). Admin-only to change. */
export const NewsBrief: GlobalConfig = {
  slug: 'news-brief',
  label: 'موجز الأخبار',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'المحتوى',
    description:
      'قسم في الصفحة الرئيسية يجمع الأخبار «عاجل» تلقائيًا في موعد ثابت، ويتنقل القارئ بينها بالسحب. الأخبار العادية والمقالات لا تدخل فيه.',
  },
  access: { read: anyone, update: adminOnly },
  hooks: { afterChange: [purgeHomepage] },
  endpoints: [
    { path: '/status', method: 'get', handler: getBriefStatus },
    { path: '/refresh', method: 'post', handler: refreshBrief },
    { path: '/remove-item', method: 'post', handler: removeBriefItem },
  ],
  fields: [
    {
      type: 'ui',
      name: 'panel',
      admin: {
        components: {
          Field: { path: '@/components/admin/NewsBriefPanel', exportName: 'NewsBriefPanel' },
        },
      },
    },
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'تفعيل موجز الأخبار',
      defaultValue: false,
      admin: {
        description:
          'عند التفعيل يُعدّ أول موجز خلال دقائق. وعند الإيقاف يختفي القسم من الموقع ولا يُعدّ أو يُرسل أي موجز.',
      },
    },
    {
      name: 'words',
      type: 'text',
      hasMany: true,
      maxRows: MAX_WORDS,
      label: 'كلمات الموجز',
      validate: (value: unknown) => {
        const words = Array.isArray(value) ? value : []
        if (words.length > MAX_WORDS) return `يمكن إضافة ${MAX_WORDS} كلمة كحد أقصى.`
        if (words.some((word) => !isUsableWord(word))) return 'كل كلمة يجب أن تحتوي على حروف أو أرقام.'
        return (
          words.every((word) => String(word).length <= MAX_WORD_LENGTH) ||
          `كل كلمة أو عبارة حتى ${MAX_WORD_LENGTH} حرفًا.`
        )
      },
      admin: {
        placeholder: 'اكتب كلمة أو عبارة واضغط Enter',
        description:
          'يدخل الموجز كل خبر «عاجل» فيه واحدة من هذه الكلمات. إذا تركتها فارغة تدخل كل الأخبار «عاجل». لا فرق بين أ وإ وا، ولا بين ة وه، ولا أثر للتشكيل. كلمة «لبنان» تطابق أيضًا «ولبنان» و«بلبنان» و«اللبنانية».',
      },
    },
    {
      name: 'interval',
      type: 'select',
      label: 'متى يُعدّ موجز جديد؟',
      required: true,
      defaultValue: String(BRIEF_INTERVAL_DEFAULT),
      options: BRIEF_INTERVAL_OPTIONS,
      admin: {
        isClearable: false,
        description:
          'المواعيد ثابتة وتبدأ من منتصف الليل: كل 4 ساعات تعني 00:00 و04:00 و08:00 وهكذا. يضم كل موجز الأخبار الجديدة منذ الموجز السابق. إذا لم يوجد خبر جديد مطابق يبقى آخر موجز ظاهرًا ولا يُرسل شيء.',
      },
    },
    {
      name: 'maxItems',
      type: 'number',
      label: 'أكبر عدد أخبار في الموجز',
      required: true,
      defaultValue: BRIEF_ITEMS_DEFAULT,
      min: BRIEF_ITEMS_MIN,
      max: BRIEF_ITEMS_MAX,
      admin: {
        step: 1,
        description: `من ${BRIEF_ITEMS_MIN} إلى ${BRIEF_ITEMS_MAX}. يدخل الأحدث أولًا، وما زاد ينتقل إلى الموجز التالي.`,
      },
    },
    {
      name: 'position',
      type: 'select',
      label: 'مكان القسم في الصفحة الرئيسية',
      required: true,
      defaultValue: 'afterTop',
      options: [...BRIEF_POSITION_OPTIONS],
      admin: { isClearable: false },
    },
    {
      name: 'afterCategory',
      type: 'relationship',
      relationTo: 'categories',
      label: 'بعد أي قسم؟',
      validate: (value: unknown, { data }: { data?: unknown }) =>
        (data as { position?: unknown } | undefined)?.position !== 'afterSection' ||
        Boolean(value) ||
        'اختر القسم الذي يظهر الموجز بعده.',
      admin: {
        condition: (data) => data?.position === 'afterSection',
        allowCreate: false,
        allowEdit: false,
        description:
          'اختر تصنيفًا له قسم في الصفحة الرئيسية. إذا لم يكن القسم ظاهرًا يظهر الموجز قبل أقسام التصنيفات.',
      },
    },
    {
      name: 'sendWebhook',
      type: 'checkbox',
      label: 'إرسال كل موجز جديد إلى الربط الخارجي (Webhook)',
      defaultValue: false,
      admin: {
        description:
          'يُرسل الموجز رسالة واحدة جاهزة إلى الأنظمة المضافة في «الربط الخارجي»، سواء أُعدّ تلقائيًا أو بزر التحديث.',
      },
    },
  ],
}
