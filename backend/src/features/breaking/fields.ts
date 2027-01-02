import type { Field } from 'payload'

import { adminFieldOnly, adminOnlyCondition } from '../../access'

/**
 * Breaking flag (docs/04, docs/19). Admin-only to write; persisted even when
 * the `breaking` flag is off so re-enabling loses no data.
 */
export const breakingFields: Field[] = [
  {
    name: 'breaking',
    type: 'checkbox',
    label: 'خبر عاجل',
    defaultValue: false,
    index: true,
    access: {
      create: adminFieldOnly,
      update: adminFieldOnly,
    },
    hooks: {
      // A duplicated article starts as an ordinary draft, not breaking.
      beforeDuplicate: [() => false],
    },
    admin: {
      condition: adminOnlyCondition,
      description:
        'يظهر عليه وسم «عاجل» في الصفحة الرئيسية لفترة محدودة بعد نشره.',
    },
  },
]
