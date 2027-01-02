export const SETTINGS_HREF = '/admin/settings'

export type SettingsLink = {
  href: string
  label: string
  description: string
  /** File name in public/admin-icons, without .svg. */
  icon: string
  /** Other words people look for; matched by the search box only. */
  keywords: string
}

export type SettingsGroup = { label: string; links: SettingsLink[] }

/**
 * Everything on the settings page (ADR-0041). The menu keeps daily work only, so
 * a new settings screen belongs here.
 */
export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    label: 'شكل الموقع',
    links: [
      {
        href: '/admin/globals/homepage',
        label: 'الصفحة الرئيسية',
        description: 'الأقسام وترتيبها وشكل أعلى الصفحة',
        icon: 'homepage',
        keywords: 'أقسام ترتيب تصميم شريط آخر الأخبار على مدار الساعة رائج إخفاء قسم',
      },
      {
        href: '/admin/globals/design-settings',
        label: 'الألوان والخطوط',
        description: 'ألوان الموقع وخط العناوين وشكل البطاقات',
        icon: 'design',
        keywords: 'لون تصميم خط نمط مظهر بطاقات',
      },
      {
        href: '/admin/globals/header',
        label: 'أعلى الموقع',
        description: 'الشعار والقائمة وزر البحث',
        icon: 'header',
        keywords: 'ترويسة هيدر شعار لوغو قائمة روابط header logo menu',
      },
      {
        href: '/admin/globals/footer',
        label: 'أسفل الموقع',
        description: 'حسابات التواصل والروابط والحقوق',
        icon: 'footer',
        keywords: 'تذييل فوتر فيسبوك واتساب إنستغرام تيليجرام يوتيوب حقوق النشر footer social',
      },
    ],
  },
  {
    label: 'الموقع والمزايا',
    links: [
      {
        href: '/admin/globals/site-settings',
        label: 'معلومات الموقع',
        description: 'الاسم والوصف والأيقونة وصلاحية الكتّاب',
        icon: 'site-settings',
        keywords: 'اسم وصف أيقونة مشاركة بريد مؤسسة كتّاب نشر favicon seo',
      },
      {
        href: '/admin/globals/feature-flags',
        label: 'تشغيل المزايا',
        description: 'شغّل أو أوقف البحث والقصص والوسوم وغيرها',
        icon: 'flags',
        keywords: 'مزايا تفعيل إيقاف بحث وسوم قصص مشاركة زمن القراءة رائج عاجل',
      },
      {
        href: '/admin/globals/news-brief',
        label: 'موجز الأخبار',
        description: 'ملخص تلقائي للأخبار العاجلة',
        icon: 'brief',
        keywords: 'موجز ملخص تلقائي كلمات موعد',
      },
    ],
  },
  {
    label: 'الإعلانات',
    links: [
      {
        href: '/admin/collections/campaigns',
        label: 'إعلاناتي',
        description: 'إعلان بصورة ورابط وتاريخ انتهاء',
        icon: 'campaigns',
        keywords: 'إعلان بانر معلن صورة',
      },
      {
        href: '/admin/globals/monetization',
        label: 'شبكات الإعلانات',
        description: 'Google AdSense وoptAd360',
        icon: 'monetization',
        keywords: 'أدسنس أرباح شبكة adsense optad ads.txt',
      },
    ],
  },
  {
    label: 'الفريق والرسائل',
    links: [
      {
        href: '/admin/collections/users',
        label: 'فريق العمل',
        description: 'أضف كاتبًا أو مسؤولًا',
        icon: 'users',
        keywords: 'مستخدم حساب كاتب مسؤول كلمة المرور',
      },
      {
        href: '/admin/collections/form-submissions',
        label: 'رسائل الزوار',
        description: 'ما وصلك من نموذج التواصل',
        icon: 'inbox',
        keywords: 'رسالة تواصل بريد نموذج',
      },
      {
        href: '/admin/collections/forms',
        label: 'نماذج التواصل',
        description: 'خانات النموذج ورسالة الشكر',
        icon: 'forms',
        keywords: 'نموذج فورم خانة',
      },
    ],
  },
  {
    label: 'أدوات متقدمة',
    links: [
      {
        href: '/admin/collections/redirects',
        label: 'تحويل الروابط',
        description: 'انقل رابطًا قديمًا إلى رابط جديد',
        icon: 'redirects',
        keywords: 'تحويل رابط قديم 301 redirect',
      },
      {
        href: '/admin/collections/webhooks',
        label: 'الربط الخارجي',
        description: 'إرسال الأخبار إلى أنظمة أخرى',
        icon: 'webhooks',
        keywords: 'ويب هوك ربط نظام webhook api',
      },
      {
        href: '/admin/collections/search',
        label: 'فهرس البحث',
        description: 'يتحدّث وحده. أعد بناءه عند الحاجة',
        icon: 'search',
        keywords: 'بحث فهرس إعادة',
      },
    ],
  },
]

/** True on a settings screen, and on any page under it. */
export function isSettingsPath(pathname: string): boolean {
  return [SETTINGS_HREF, ...SETTINGS_GROUPS.flatMap((group) => group.links.map((link) => link.href))].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  )
}
