import type { Condition, Field, GlobalConfig } from 'payload'

import { adminOnly, anyone, hiddenFromAuthors } from '../access'
import {
  firstBadAdsTxtLine,
  normalizeAdNetwork,
  parseAdsenseClient,
  parseAdsenseSlot,
  parseOptadScript,
  parseUnitCode,
  type AdNetwork,
} from '../features/ads/lib/networks'
import { AD_POSITION_OPTIONS } from '../features/ads/lib/positions'
import { purgeEverythingAfterSave } from '../hooks/globals'

const whenNetwork =
  (network: AdNetwork): Condition =>
  (data) =>
    normalizeAdNetwork(data?.network) === network

const whenAnyNetwork: Condition = (data) => normalizeAdNetwork(data?.network) !== 'none'

/** Accept the whole pasted code: keep the part we use, or say what is wrong. */
function pasted(parse: (value: unknown) => string | null, error: string, optional = false) {
  return {
    hooks: {
      beforeValidate: [({ value }: { value?: unknown }) => parse(value) ?? value],
    },
    validate: (value: unknown, { event }: { event?: string }) => {
      if (event === 'onChange') return true
      if (!value || (typeof value === 'string' && !value.trim())) return optional || error
      return parse(value) !== null || error
    },
  }
}

/** Per-position codes, for admins who want separate units and reports. */
function unitRows(name: string, label: string, network: AdNetwork, description: string, code: Field): Field {
  return {
    name,
    type: 'array',
    label,
    labels: { singular: 'مكان', plural: 'أماكن' },
    admin: { condition: whenNetwork(network), initCollapsed: false, description },
    validate: (value: unknown) => {
      const positions = Array.isArray(value)
        ? value.map((row: { position?: unknown }) => row?.position).filter(Boolean)
        : []
      return new Set(positions).size === positions.length || 'اختر كل مكان مرة واحدة فقط.'
    },
    fields: [
      {
        name: 'position',
        type: 'select',
        label: 'المكان',
        required: true,
        options: AD_POSITION_OPTIONS,
      },
      code,
    ],
  }
}

/** Which ad network the site uses and its codes. Admin-only to change. */
export const Monetization: GlobalConfig = {
  // Not "ads": ad blockers cancel such admin requests (ADR-0036).
  slug: 'monetization',
  label: 'إعدادات الإعلانات',
  admin: {
    hideAPIURL: true,
    hidden: hiddenFromAuthors,
    group: 'الإعلانات',
    description:
      'اختر إعلاناتك وحدها، أو معها إعلانات AdSense أو optAd360.',
  },
  access: {
    // Everything here is public in the page or in ads.txt anyway.
    read: anyone,
    update: adminOnly,
  },
  hooks: { afterChange: [purgeEverythingAfterSave('monetization')] },
  fields: [
    {
      name: 'adsEnabled',
      type: 'checkbox',
      label: 'إظهار الإعلانات في الموقع',
      defaultValue: true,
      admin: { description: 'أوقفه لإخفاء كل الإعلانات فورًا، إعلاناتك وإعلانات الشبكة.' },
    },
    {
      name: 'network',
      type: 'radio',
      label: 'أي إعلانات تظهر؟',
      required: true,
      defaultValue: 'none',
      options: [
        { value: 'none', label: 'إعلاناتي فقط' },
        { value: 'adsense', label: 'إعلاناتي + Google AdSense' },
        { value: 'optad360', label: 'إعلاناتي + optAd360' },
      ],
      admin: {
        layout: 'horizontal',
        description: 'إعلاناتك تظهر دائمًا أولًا، والشبكة تملأ الأماكن الفارغة. تعمل شبكة واحدة في كل وقت، وبيانات الأخرى تبقى محفوظة.',
      },
    },
    {
      type: 'ui',
      name: 'guide',
      admin: {
        condition: whenAnyNetwork,
        components: {
          Field: { path: '@/components/admin/AdNetworkGuide', exportName: 'AdNetworkGuide' },
        },
      },
    },
    {
      name: 'adsenseClient',
      type: 'text',
      label: 'رقم الناشر في AdSense',
      ...pasted(parseAdsenseClient, 'الصق رقم الناشر، مثل ca-pub-1234567890123456.'),
      admin: {
        condition: whenNetwork('adsense'),
        placeholder: 'ca-pub-1234567890123456',
        description: 'الصق الرقم أو كود AdSense كاملًا، وسنأخذ منه الرقم.',
      },
    },
    {
      name: 'adsenseSlot',
      type: 'text',
      label: 'رقم الوحدة الإعلانية',
      ...pasted(parseAdsenseSlot, 'الصق رقم الوحدة الإعلانية، مثل 1234567890.'),
      admin: {
        condition: whenNetwork('adsense'),
        placeholder: '1234567890',
        description:
          'أنشئ في AdSense وحدة «إعلانات على الشبكة الإعلانية» واحدة والصق كودها أو رقمها (data-ad-slot). تُستخدم في كل الأماكن.',
      },
    },
    {
      name: 'optadScript',
      type: 'textarea',
      label: 'سكربت optAd360',
      ...pasted(parseOptadScript, 'الصق السكربت الذي وصلك من optAd360 كما هو.'),
      admin: {
        condition: whenNetwork('optad360'),
        rows: 2,
        placeholder: '<script async src="//get.optad360.io/sf/…/plugin.min.js"></script>',
        description: 'الصق السكربت الذي أرسلته لك optAd360 بالبريد أو من لوحتها.',
      },
    },
    {
      name: 'optadCmpScript',
      type: 'textarea',
      label: 'سكربت الموافقة CMP من optAd360 (اختياري)',
      ...pasted(parseOptadScript, 'الصق سكربت CMP الذي وصلك من optAd360 كما هو.', true),
      admin: {
        condition: whenNetwork('optad360'),
        rows: 2,
        placeholder: '<script async src="//cmp.optad360.io/items/….min.js"></script>',
        description: 'يعرض رسالة الموافقة لزوار أوروبا. اطلبه من optAd360 إن لم يصلك.',
      },
    },
    {
      name: 'networkPositions',
      type: 'select',
      label: 'أماكن إعلانات الشبكة',
      hasMany: true,
      options: AD_POSITION_OPTIONS,
      defaultValue: [
        'home_after_top',
        'home_sections_2',
        'article_in_body_1',
        'article_after_body',
        'article_rail',
      ],
      admin: {
        condition: whenAnyNetwork,
        description: 'تظهر إعلانات الشبكة هنا عندما لا يوجد إعلان خاص بك في المكان نفسه.',
        components: {
          Field: { path: '@/components/admin/AdPositionsField', exportName: 'AdPositionsField' },
        },
      },
    },
    unitRows(
      'adsenseUnits',
      'وحدة مختلفة لبعض الأماكن (اختياري)',
      'adsense',
      'لمن يريد تقارير منفصلة لكل مكان. اتركه فارغًا لاستخدام الوحدة نفسها في كل الأماكن.',
      {
        name: 'slot',
        type: 'text',
        label: 'رقم الوحدة أو كودها',
        ...pasted(parseAdsenseSlot, 'الصق رقم الوحدة الإعلانية، مثل 1234567890.'),
      },
    ),
    unitRows(
      'optadUnits',
      'أكواد أماكن optAd360 (إن وصلتك)',
      'optad360',
      'إذا أعطتك optAd360 كودًا لمكان معين فألصقه هنا. وإلا فاتركه فارغًا: تضع optAd360 إعلاناتها بنفسها.',
      {
        name: 'code',
        type: 'textarea',
        label: 'كود المكان',
        ...pasted(
          parseUnitCode,
          'الصق كود المكان فقط (وسم ins أو div فارغ) دون وسم script. السكربت الرئيسي مكانه في الأعلى.',
        ),
        admin: { rows: 3 },
      },
    ),
    {
      name: 'adsTxt',
      type: 'textarea',
      label: 'أسطر ads.txt',
      maxLength: 200_000,
      validate: (value: unknown, { event }: { event?: string }) => {
        if (event === 'onChange') return true
        const line = firstBadAdsTxtLine(value)
        return line === null || `السطر ${line} غير صحيح. انسخ الأسطر من الشبكة كما هي.`
      },
      admin: {
        condition: whenAnyNetwork,
        rows: 6,
        description:
          'سطر Google يُضاف تلقائيًا. الصق هنا الأسطر التي تعطيك إياها optAd360 أو أي شبكة أخرى.',
      },
    },
  ],
}
