import type { Field } from 'payload'

import { HOMEPAGE_TICKER_SOURCE_OPTIONS } from './sources'
import {
  TICKER_LIMIT_DEFAULT,
  TICKER_LIMIT_MAX,
  TICKER_LIMIT_MIN,
  TICKER_ORDER_OPTIONS,
  TICKER_STYLE_OPTIONS,
  TICKER_TITLE_DEFAULT,
  TICKER_TITLE_MAX_LENGTH,
} from './ticker'

const whenEnabled = (data: { tickerEnabled?: unknown }) => data?.tickerEnabled !== false

/** Homepage settings for the "على مدار الساعة" box, in the order an editor decides them. */
export const tickerSettingsFields: Field[] = [
  {
    name: 'tickerEnabled',
    type: 'checkbox',
    label: 'إظهار الشريط في الصفحة الرئيسية',
    defaultValue: true,
  },
  {
    name: 'tickerTitle',
    type: 'text',
    label: 'عنوان الشريط',
    defaultValue: TICKER_TITLE_DEFAULT,
    maxLength: TICKER_TITLE_MAX_LENGTH,
    admin: {
      condition: whenEnabled,
      description: `إذا تركته فارغًا يظهر «${TICKER_TITLE_DEFAULT}».`,
    },
  },
  {
    name: 'tickerStyle',
    type: 'select',
    label: 'شكل الشريط',
    required: true,
    defaultValue: 'timeline',
    options: [...TICKER_STYLE_OPTIONS],
    admin: { condition: whenEnabled },
  },
  {
    name: 'tickerSource',
    type: 'select',
    label: 'ماذا يعرض؟',
    required: true,
    defaultValue: 'both',
    options: HOMEPAGE_TICKER_SOURCE_OPTIONS,
    admin: {
      condition: whenEnabled,
      description:
        '«الأخبار العاجلة» هي العناوين التي تضيفها من صفحة الأخبار العاجلة. إذا اخترتها وحدها ولم توجد عناوين نشطة يختفي الشريط.',
    },
  },
  {
    name: 'tickerOrder',
    type: 'select',
    label: 'ترتيب الأخبار',
    required: true,
    defaultValue: 'breakingFirst',
    options: [...TICKER_ORDER_OPTIONS],
    admin: { condition: whenEnabled },
  },
  {
    name: 'tickerLimit',
    type: 'number',
    label: 'عدد الأخبار',
    required: true,
    defaultValue: TICKER_LIMIT_DEFAULT,
    min: TICKER_LIMIT_MIN,
    max: TICKER_LIMIT_MAX,
    admin: {
      condition: whenEnabled,
      step: 1,
      description: `من ${TICKER_LIMIT_MIN} إلى ${TICKER_LIMIT_MAX}. على الكمبيوتر تُمرَّر القائمة داخل الشريط إذا كانت أطول من الأخبار بجانبها، وعلى الهاتف تظهر كلها تحت بعضها.`,
    },
  },
  {
    name: 'tickerHighlightBreaking',
    type: 'checkbox',
    label: 'إبراز أحدث خبر عاجل',
    defaultValue: true,
    admin: {
      condition: whenEnabled,
      description: 'يظهر أحدث خبر عاجل بخط أكبر وخلفية ملوّنة خفيفة.',
    },
  },
  {
    name: 'tickerShowTime',
    type: 'checkbox',
    label: 'إظهار الوقت',
    defaultValue: true,
    admin: {
      condition: whenEnabled,
      description: 'الساعة لأخبار اليوم، والتاريخ للأخبار الأقدم.',
    },
  },
]
