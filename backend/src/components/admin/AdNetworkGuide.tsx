'use client'

import { useFormFields } from '@payloadcms/ui'
import { ExternalLink } from 'lucide-react'

const STEPS = {
  adsense: {
    title: 'خطوات تشغيل Google AdSense',
    steps: [
      'الصق رقم الناشر ورقم الوحدة الإعلانية هنا، ثم احفظ.',
      'في AdSense أضف موقعك، واختر «مقتطف ملف Ads.txt» للتحقق منه. الملف جاهز في موقعك بعد الحفظ.',
      'من «الخصوصية والمراسلة» في AdSense انشر رسالة الموافقة لزوار أوروبا وبريطانيا وسويسرا.',
      'انتظر موافقة Google على الموقع. قبلها تبقى أماكن الشبكة فارغة، وهذا طبيعي.',
      'لا تضغط على إعلانات موقعك، فقد توقف Google حسابك.',
    ],
  },
  optad360: {
    title: 'خطوات تشغيل optAd360',
    steps: [
      'سجّل موقعك في optAd360 وانتظر الموافقة والسكربت الخاص بك.',
      'الصق أسطر ads.txt التي تعطيك إياها في آخر هذه الصفحة. لا تعمل إعلاناتها جيدًا دونها.',
      'الصق السكربت، وسكربت الموافقة CMP لزوار أوروبا، ثم احفظ.',
      'أبلغ optAd360 أن السكربت أصبح في الموقع، وهي تضبط الإعلانات من عندها.',
    ],
  },
} as const

/** What to do for the chosen network, in order. Text only; it saves nothing. */
export function AdNetworkGuide() {
  const network = useFormFields(([fields]) => fields?.network?.value)
  const guide = network === 'adsense' || network === 'optad360' ? STEPS[network] : null
  if (!guide) return null
  return (
    <section className="cp-ad-guide" aria-labelledby="cp-ad-guide-title">
      <h2 id="cp-ad-guide-title">{guide.title}</h2>
      <ol>
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p>
        الشبكات تستخدم ملفات تعريف الارتباط، فحدّث صفحة «سياسة الخصوصية» في موقعك لتذكر ذلك.
      </p>
      <a href="/ads.txt" target="_blank" rel="noopener noreferrer">
        <ExternalLink size={15} strokeWidth={1.9} aria-hidden="true" />
        <span>افتح ملف ads.txt</span>
      </a>
    </section>
  )
}
