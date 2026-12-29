import type { Access, CollectionConfig, DateFieldValidation, Where } from 'payload'

import { adminOnly, hiddenFromAuthors, isAdminUser } from '../../../access'
import { isSafeNavUrl } from '../../../lib/validation'
import { purgeAfterAdChange, purgeAfterAdDelete } from '../hooks'
import { AD_POSITION_OPTIONS, ltr } from '../lib/positions'
import { UPCOMING_AD_MS } from '../lib/slots'

/** Visitors can read only ads that are running or about to start. */
const campaignsRead: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const now = Date.now()
  const running: Where = {
    and: [
      { enabled: { equals: true } },
      { startAt: { less_than_equal: new Date(now + UPCOMING_AD_MS).toISOString() } },
      { endAt: { greater_than: new Date(now).toISOString() } },
    ],
  }
  return running
}

/** "example.com/offer" is what people type; make it a full secure link. */
export function completeAdUrl(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const url = value.trim()
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(?=[/?#]|$)/i.test(url) ? `https://${url}` : url
}

const validateEnd: DateFieldValidation = (value, { siblingData }) => {
  if (!value) return 'اختر متى ينتهي الإعلان.'
  const start = (siblingData as { startAt?: string | Date } | undefined)?.startAt
  if (start && new Date(value).getTime() <= new Date(start).getTime()) {
    return 'يجب أن يكون وقت الانتهاء بعد وقت البدء.'
  }
  return true
}

const dateAdmin = {
  width: '50%',
  date: { pickerAppearance: 'dayAndTime' as const, displayFormat: 'yyyy/MM/dd HH:mm', timeFormat: 'HH:mm' },
}

/**
 * One ad sold by the site itself: a picture, a link, dates and positions.
 *
 * Named `campaigns` because ad blockers cancel requests to `/api/ads`, which
 * would break this admin page for any admin who uses one (ADR-0036).
 */
export const Campaigns: CollectionConfig = {
  slug: 'campaigns',
  labels: { singular: 'إعلان', plural: 'الإعلانات' },
  defaultSort: '-endAt',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعلانات',
    useAsTitle: 'name',
    defaultColumns: ['name', 'positions', 'startAt', 'endAt', 'enabled'],
    description:
      'إعلاناتك الخاصة: صورة ورابط وتاريخ بدء وانتهاء. يظهر الإعلان ويختفي وحده في الوقت الذي تختاره.',
    components: {
      beforeListTable: [
        { path: '@/components/admin/CampaignGallery', exportName: 'CampaignGallery' },
      ],
    },
  },
  access: {
    read: campaignsRead,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  hooks: {
    afterChange: [purgeAfterAdChange],
    afterDelete: [purgeAfterAdDelete],
  },
  fields: [
    {
      type: 'ui',
      name: 'status',
      admin: {
        components: {
          Field: { path: '@/components/admin/CampaignStatus', exportName: 'CampaignStatusBanner' },
        },
      },
    },
    {
      name: 'name',
      type: 'text',
      label: 'اسم الإعلان',
      required: true,
      maxLength: 120,
      admin: {
        placeholder: 'متجر الأمل: خصومات الشتاء',
        description: 'اسم المعلن أو العرض. تقرؤه أيضًا برامج القراءة للمكفوفين بدل الصورة.',
      },
    },
    {
      name: 'url',
      type: 'text',
      label: 'رابط الإعلان',
      required: true,
      maxLength: 2000,
      hooks: { beforeValidate: [({ value }) => completeAdUrl(value)] },
      validate: (value: unknown, { event }: { event?: string }) => {
        if (event === 'onChange') return true
        if (!value) return 'أضف الرابط الذي يفتح عند الضغط على الإعلان.'
        return (
          isSafeNavUrl(value) ||
          'اكتب رابطًا يبدأ بـ https:// أو مسارًا داخل الموقع يبدأ بـ / .'
        )
      },
      admin: {
        placeholder: 'https://example.com',
        description: 'الصفحة التي تفتح عند الضغط على الإعلان.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'campaign-images' as never,
          label: 'صورة الإعلان',
          required: true,
          admin: {
            width: '50%',
            description: 'المقاس المناسب مكتوب تحت كل مكان في الأسفل. تظهر الصورة كاملة دون قص.',
          },
        },
        {
          name: 'mobileImage',
          type: 'upload',
          relationTo: 'campaign-images' as never,
          label: 'صورة للهاتف (اختياري)',
          admin: {
            width: '50%',
            description:
              `الصورة العريضة تصبح صغيرة جدًا على الهاتف. الأفضل إضافة صورة ${ltr('320×100')} أو ${ltr('300×250')}.`,
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'startAt',
          type: 'date',
          label: 'يبدأ في',
          required: true,
          index: true,
          defaultValue: () => new Date().toISOString(),
          admin: dateAdmin,
        },
        {
          name: 'endAt',
          type: 'date',
          label: 'ينتهي في',
          required: true,
          index: true,
          validate: validateEnd,
          admin: dateAdmin,
        },
      ],
    },
    {
      name: 'positions',
      type: 'select',
      label: 'أين يظهر؟',
      hasMany: true,
      required: true,
      options: AD_POSITION_OPTIONS,
      admin: {
        description:
          'اضغط على مكان أو أكثر. إذا اخترت المكان نفسه لأكثر من إعلان، تظهر الإعلانات بالتناوب.',
        components: {
          Field: { path: '@/components/admin/AdPositionsField', exportName: 'AdPositionsField' },
        },
      },
    },
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'مفعّل',
      defaultValue: true,
      admin: { description: 'أوقفه لإخفاء الإعلان مؤقتًا دون حذفه.' },
    },
  ],
}
