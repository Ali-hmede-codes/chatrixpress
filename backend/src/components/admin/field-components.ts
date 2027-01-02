import type { SelectField } from 'payload'

/** Which drawing set `ChoiceField` shows beside each option; `text` has none. */
export type ChoiceKind =
  | 'text'
  | 'topLayout'
  | 'sectionLayout'
  | 'preset'
  | 'font'
  | 'density'
  | 'headerStyle'
  | 'cardStyle'

type SelectFieldComponent = NonNullable<
  NonNullable<NonNullable<SelectField['admin']>['components']>['Field']
>

/** `admin.components.Field` for a select shown as pictures instead of a dropdown. */
export const pictureChoices = (kind: ChoiceKind): SelectFieldComponent => ({
  path: '@/components/admin/ChoiceField',
  exportName: 'ChoiceField',
  clientProps: { kind },
})

/** The same as plain buttons, for a few short options. */
export const choiceButtons: SelectFieldComponent = pictureChoices('text')
