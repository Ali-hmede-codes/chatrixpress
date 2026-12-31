import type {
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  CollectionConfig,
} from 'payload'

import { adminOnly, hiddenFromAuthors, noone } from '../../access'
import { resendDelivery, revealSecret, rotateSecret, testWebhook } from './endpoints'
import { checkWebhookUrl, WEBHOOK_URL_MAX_LENGTH } from './lib/address'
import { generateWebhookSecret } from './lib/signature'

const createSecret: CollectionBeforeChangeHook = ({ data, operation, req }) =>
  operation === 'create'
    ? { ...data, secret: req.payload.encrypt(generateWebhookSecret()) }
    : data

const deleteDeliveries: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.db.deleteMany({
    collection: 'webhook-deliveries',
    where: { webhook: { equals: id } },
    req,
  })
}

const never = () => false

/** One receiving system. Admin-only in every direction (docs/25-webhooks.md). */
export const Webhooks: CollectionConfig = {
  slug: 'webhooks',
  labels: { singular: 'ربط خارجي', plural: 'الربط الخارجي (Webhook)' },
  disableDuplicate: true,
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإدارة',
    useAsTitle: 'name',
    defaultColumns: ['name', 'url', 'updatedAt'],
    description:
      'أرسل الأخبار العاجلة والمقالات الجديدة تلقائيًا إلى أي نظام خارجي، مثل نظام واتساب. أضف رابط النظام فقط، ويمكنك إضافة أكثر من رابط.',
  },
  access: {
    read: adminOnly,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  hooks: {
    beforeChange: [createSecret],
    beforeDelete: [deleteDeliveries],
  },
  endpoints: [
    { path: '/:id/reveal-secret', method: 'post', handler: revealSecret },
    { path: '/:id/rotate-secret', method: 'post', handler: rotateSecret },
    { path: '/:id/test', method: 'post', handler: testWebhook },
  ],
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'الاسم',
      required: true,
      maxLength: 80,
      admin: { placeholder: 'نظام واتساب' },
    },
    {
      name: 'url',
      type: 'text',
      label: 'رابط الاستقبال',
      required: true,
      maxLength: WEBHOOK_URL_MAX_LENGTH,
      hooks: {
        beforeValidate: [({ value }) => (typeof value === 'string' ? value.trim() : value)],
      },
      // The browser cannot know the server's settings; the server decides.
      validate: (value: unknown, { event }: { event?: string }) => {
        if (event === 'onChange') return true
        const result = checkWebhookUrl(value)
        return result.ok || result.error
      },
      admin: {
        placeholder: 'https://example.com/webhook',
        description: 'الرابط في نظامك الذي سيستقبل الأخبار. يجب أن يكون رابط https آمنًا.',
      },
    },
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'مفعّل',
      defaultValue: true,
      admin: { description: 'أوقفه لإيقاف الإرسال مؤقتًا دون حذف الربط.' },
    },
    {
      name: 'sendBreakingNews',
      type: 'checkbox',
      label: 'إرسال الأخبار العاجلة',
      defaultValue: true,
      admin: {
        description:
          'كل خبر تضيفه من صفحة الأخبار العاجلة، عاجلًا كان أو عاديًا، مع صورته أو فيديوه.',
      },
    },
    {
      name: 'sendArticles',
      type: 'checkbox',
      label: 'إرسال المقالات الجديدة',
      defaultValue: true,
      admin: { description: 'يُرسل المقال مرة واحدة عند نشره، ولا يُرسل عند تعديله.' },
    },
    {
      name: 'sendNewsBrief',
      type: 'checkbox',
      label: 'إرسال موجز الأخبار',
      defaultValue: true,
      admin: {
        description: 'كل موجز جديد، إذا كان الإرسال مفعّلًا أيضًا في صفحة «موجز الأخبار».',
      },
    },
    {
      // Encrypted, never returned by the API; admins use reveal-secret.
      name: 'secret',
      type: 'text',
      hidden: true,
      access: { create: never, read: never, update: never },
    },
    {
      type: 'ui',
      name: 'panel',
      admin: {
        components: {
          Field: { path: '@/components/admin/WebhookPanel', exportName: 'WebhookPanel' },
        },
      },
    },
  ],
}

/** Delivery log, written only by the server. Shown inside the webhook page. */
export const WebhookDeliveries: CollectionConfig = {
  slug: 'webhook-deliveries',
  labels: { singular: 'عملية إرسال', plural: 'سجل الإرسال' },
  admin: { hideAPIURL: true, hidden: true, useAsTitle: 'title' },
  access: {
    read: adminOnly,
    create: noone,
    update: noone,
    delete: noone,
  },
  endpoints: [{ path: '/:id/resend', method: 'post', handler: resendDelivery }],
  indexes: [{ fields: ['event', 'sourceId'] }],
  fields: [
    { name: 'webhook', type: 'relationship', relationTo: 'webhooks' as never, index: true },
    {
      name: 'event',
      type: 'select',
      required: true,
      options: ['breaking_news.created', 'article.published', 'news_brief.created'],
    },
    { name: 'sourceId', type: 'text', required: true },
    { name: 'title', type: 'text' },
    { name: 'messageId', type: 'text', required: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      index: true,
      options: ['pending', 'success', 'failed', 'cancelled'],
    },
    { name: 'attempts', type: 'number', defaultValue: 0 },
    { name: 'responseStatus', type: 'number' },
    { name: 'error', type: 'text' },
    { name: 'lastAttemptAt', type: 'date' },
  ],
}
