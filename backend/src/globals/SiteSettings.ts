import { APIError } from 'payload'
import type { Field, GlobalBeforeValidateHook, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  assertHttpsIfPresent,
  purgeEverythingAfterSave,
  validateHttpsUrl,
} from '../hooks/globals'
import { faviconValidationError, type FaviconMediaLike } from '../lib/site-icons'
import { isEmailLike } from '../lib/validation'

const validateSiteSettings: GlobalBeforeValidateHook = async ({ data, req }) => {
  if (!data) return data
  assertHttpsIfPresent(data.publishingPrinciplesUrl, 'رابط مبادئ النشر')
  assertHttpsIfPresent(data.correctionsPolicyUrl, 'رابط سياسة التصحيحات')
  assertHttpsIfPresent(data.mastheadUrl, 'رابط هيئة التحرير')
  const faviconValue = (data as { favicon?: unknown }).favicon
  if (faviconValue !== null && faviconValue !== undefined && faviconValue !== '') {
    const faviconId =
      typeof faviconValue === 'object' && faviconValue !== null && 'id' in faviconValue
        ? (faviconValue as { id?: unknown }).id
        : faviconValue
    if (typeof faviconId !== 'string' && typeof faviconId !== 'number') {
      throw new APIError('أيقونة الموقع المختارة غير صالحة. اختر صورة من الوسائط.', 400)
    }
    let media: unknown
    try {
      media = await req.payload.findByID({
        collection: 'media',
        id: faviconId,
        depth: 0,
        overrideAccess: true,
        req,
      })
    } catch {
      throw new APIError('لم يتم العثور على ملف الأيقونة المختار. ارفع صورة جديدة ثم اخترها.', 400)
    }
    const faviconError = faviconValidationError(media as FaviconMediaLike)
    if (faviconError) throw new APIError(faviconError, 400)
  }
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

const TABS: Array<{ label: string; description?: string; names: string[] }> = [
  { label: 'الاسم والصور', names: ['siteName', 'siteDescription', 'logo', 'favicon', 'defaultOgImage'] },
  { label: 'الكتّاب', names: ['authorsCanPublish'] },
  {
    label: 'بيانات المؤسسة',
    description: 'كلها اختيارية، وتقرؤها محركات البحث.',
    names: [
      'organizationName',
      'contactEmail',
      'organizationSameAs',
      'publishingPrinciplesUrl',
      'correctionsPolicyUrl',
      'mastheadUrl',
    ],
  },
]

/** Unnamed tabs, so every field keeps its path. */
function inTabs(fields: Field[]): Field[] {
  return [
    {
      type: 'tabs',
      tabs: TABS.map(({ label, description, names }) => ({
        label,
        description,
        fields: names.flatMap((name) =>
          fields.filter((field) => 'name' in field && field.name === name),
        ),
      })),
    },
  ]
}

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'معلومات الموقع',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعدادات',
  },
  access: {
    read: anyone,
    update: adminOnly,
  },
  hooks: {
    beforeValidate: [validateSiteSettings],
    afterChange: [purgeEverythingAfterSave('site-settings')],
  },
  fields: inTabs([
    {
      name: 'siteName',
      type: 'text',
      label: 'اسم الموقع',
      required: true,
      maxLength: 120,
      admin: {
        description: 'يظهر في الموقع ولوحة التحكم ونتائج Google.',
      },
    },
    {
      name: 'siteDescription',
      type: 'textarea',
      label: 'وصف الموقع',
      required: true,
      maxLength: 300,
      admin: {
        description: 'جملة أو جملتان تظهران تحت اسم موقعك في نتائج البحث.',
      },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      label: 'الشعار لمحركات البحث',
      admin: {
        description:
          'صورة مربعة 512×512. تظهر أعلى الموقع أيضًا إن لم تضع شعارًا هناك.',
      },
    },
    {
      name: 'favicon',
      type: 'upload',
      relationTo: 'media',
      label: 'أيقونة المتصفح',
      admin: {
        description:
          'الصورة الصغيرة بجانب اسم الصفحة في المتصفح. PNG مربعة 512×512. إن تركتها فارغة تبقى الأيقونة الافتراضية.',
      },
    },
    {
      name: 'defaultOgImage',
      type: 'upload',
      relationTo: 'media',
      label: 'صورة المشاركة',
      admin: {
        description: 'تظهر عند مشاركة رابط ليس له صورة على واتساب وفيسبوك. الأفضل 1200×630.',
      },
    },
    {
      name: 'authorsCanPublish',
      type: 'checkbox',
      label: 'الكتّاب ينشرون دون مراجعة',
      defaultValue: false,
      admin: {
        description:
          'إذا أوقفته تُحفظ مقالات الكتّاب كمسودات حتى تنشرها أنت. وفي الحالتين لا يحذف الكاتب مقالًا ولا يعدّل مقالات غيره.',
      },
    },
    {
      name: 'organizationName',
      type: 'text',
      label: 'الاسم الرسمي للمؤسسة',
      maxLength: 160,
      admin: {
        description: 'إن تركته فارغًا يُستخدم اسم الموقع.',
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
        description: 'روابط https لحسابات الموقع الرسمية فقط، حتى 10.',
      },
    },
    {
      name: 'contactEmail',
      type: 'text',
      label: 'بريد التواصل التحريري',
      maxLength: 254,
      admin: {
        description: 'يراه الجميع. اتركه فارغًا لإخفائه.',
      },
    },
    {
      name: 'publishingPrinciplesUrl',
      type: 'text',
      label: 'رابط مبادئ النشر',
      maxLength: 300,
      validate: validateHttpsUrl,
      admin: {
        description: 'رابط https كامل.',
      },
    },
    {
      name: 'correctionsPolicyUrl',
      type: 'text',
      label: 'رابط سياسة التصحيحات',
      maxLength: 300,
      validate: validateHttpsUrl,
      admin: {
        description: 'رابط https كامل.',
      },
    },
    {
      name: 'mastheadUrl',
      type: 'text',
      label: 'رابط هيئة التحرير',
      maxLength: 300,
      validate: validateHttpsUrl,
      admin: {
        description: 'رابط https كامل.',
      },
    },
  ]),
}
