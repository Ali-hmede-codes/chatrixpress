import { APIError } from 'payload'
import type { Field, GlobalBeforeValidateHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  assertHttpsIfPresent,
  purgeEverythingAfterSave,
  validateHttpsUrl,
} from '../hooks/globals'
import { isEmailLike } from '../lib/validation'

const validateSiteSettings: GlobalBeforeValidateHook = ({ data }) => {
  if (!data) return data
  assertHttpsIfPresent(data.publishingPrinciplesUrl, 'رابط مبادئ النشر')
  assertHttpsIfPresent(data.correctionsPolicyUrl, 'رابط سياسة التصحيحات')
  assertHttpsIfPresent(data.mastheadUrl, 'رابط هيئة التحرير')
  if (data.contactEmail && !isEmailLike(data.contactEmail)) {
    throw new APIError('بريد التواصل يجب أن يكون بريدًا إلكترونيًا صالحًا.', 400)
  }
  if (Array.isArray(data.organizationSameAs)) {
    const bad = data.organizationSameAs.find(
      (entry: unknown) => typeof entry === 'string' && entry.trim() && !validateHttpsUrl(entry),
    )
    if (bad) {
      throw new APIError('روابط الحسابات الرسمية يجب أن تكون روابط https:// صالحة.', 400)
    }
  }
  return data
}

const ADVANCED_SITE_FIELDS = new Set([
  'organizationName',
  'organizationSameAs',
  'contactEmail',
  'publishingPrinciplesUrl',
  'correctionsPolicyUrl',
  'mastheadUrl',
])

function withAdvancedSiteFields(fields: Field[]): Field[] {
  const primary = fields.filter(
    (field) => !('name' in field) || !ADVANCED_SITE_FIELDS.has(String(field.name)),
  )
  const advanced = fields.filter(
    (field) => 'name' in field && ADVANCED_SITE_FIELDS.has(String(field.name)),
  )
  return [
    ...primary,
    {
      type: 'collapsible',
      label: 'بيانات المؤسسة والسياسات',
      admin: {
        initCollapsed: true,
        description: 'اختيارية: تستخدم في بيانات البحث والسياسات العامة.',
      },
      fields: advanced,
    },
  ]
}

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'إعدادات الموقع',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
    description:
      'الأساسيات: اسم الموقع ووصفه وشعاره وصورة المشاركة. الحقول الاختيارية الإضافية داخل «بيانات المؤسسة والسياسات».',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    beforeValidate: [validateSiteSettings],
    afterChange: [purgeEverythingAfterSave('site-settings')],
  },
  fields: withAdvancedSiteFields([
    {
      name: 'siteName',
      type: 'text',
      label: 'اسم الموقع',
      required: true,
      maxLength: 120,
      admin: {
        description: 'يظهر في عناوين الصفحات، وفي بيانات Organization/WebSite، وفي خريطة أخبار Google.',
      },
    },
    {
      name: 'siteDescription',
      type: 'textarea',
      label: 'وصف الموقع',
      required: true,
      maxLength: 300,
      admin: {
        description: 'الوصف الافتراضي لمحركات البحث ووصف المؤسسة في JSON-LD.',
      },
    },
    {
      name: 'logo',
      type: 'relationship',
      relationTo: 'media',
      label: 'شعار الموقع',
      admin: {
        description:
          'يُستخدم في Organization/WebSite JSON-LD وفي الترويسة احتياطيًا. يُستحسن رفعه قبل الإطلاق (مقاس مربع 512×512).',
      },
    },
    {
      name: 'defaultOgImage',
      type: 'relationship',
      relationTo: 'media',
      label: 'صورة المشاركة الافتراضية (OG)',
      admin: {
        description: 'تُستخدم عند غياب صورة غلاف أو صورة OG مخصصة للمقال أو الصفحة. المقاس المثالي 1200×630.',
      },
    },
    {
      name: 'organizationName',
      type: 'text',
      label: 'الاسم القانوني / المؤسسي',
      maxLength: 160,
      admin: {
        description: 'اختياري. إن تركته فارغًا يُستخدم اسم الموقع.',
      },
    },
    {
      name: 'organizationSameAs',
      type: 'text',
      label: 'الحسابات الرسمية (روابط https)',
      hasMany: true,
      validate: (value: unknown) =>
        !Array.isArray(value) || value.length <= 10 ? true : 'يمكن إضافة 10 روابط كحد أقصى.',
      admin: {
        description: 'روابط https لحسابات الموقع الرسمية الموثقة فقط (تُستخدم في sameAs). لا تكتب روابط غير مؤكدة.',
      },
    },
    {
      name: 'contactEmail',
      type: 'text',
      label: 'بريد التواصل التحريري',
      maxLength: 254,
      admin: {
        description: 'اختياري. يظهر علنًا في JSON-LD (ContactPoint) وفي صفحة التواصل إن أردت. اتركه فارغًا لإخفائه.',
      },
    },
    {
      name: 'publishingPrinciplesUrl',
      type: 'text',
      label: 'رابط مبادئ النشر',
      maxLength: 300,
      validate: validateHttpsUrl,
      admin: {
        description: 'اختياري. رابط https لصفحة مبادئ النشر (publishingPrinciples).',
      },
    },
    {
      name: 'correctionsPolicyUrl',
      type: 'text',
      label: 'رابط سياسة التصحيحات',
      maxLength: 300,
      validate: validateHttpsUrl,
      admin: {
        description: 'اختياري. رابط https لصفحة سياسة التصحيحات (correctionsPolicy).',
      },
    },
    {
      name: 'mastheadUrl',
      type: 'text',
      label: 'رابط هيئة التحرير',
      maxLength: 300,
      validate: validateHttpsUrl,
      admin: {
        description: 'اختياري. رابط https لصفحة هيئة التحرير (masthead).',
      },
    },
  ]),
}
