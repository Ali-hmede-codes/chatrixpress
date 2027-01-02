'use client'

import { UploadField, useFormFields } from '@payloadcms/ui'
import type { UploadFieldClientComponent } from 'payload'
import { useRef } from 'react'

import { useImageOnly } from './useImageOnly'

/** The article's cover photo: Payload's upload box that takes pictures only. */
export const CoverImageField: UploadFieldClientComponent = (props) => {
  const box = useRef<HTMLDivElement>(null)
  const fileError = useImageOnly(box, true)
  const field = useFormFields(([fields]) => fields?.[props.path])
  // After a refused publish Payload only has a small tooltip that is easy to miss.
  const error = field?.value ? '' : fileError || (field?.valid === false && field.errorMessage) || ''

  return (
    <div className="cp-cover" ref={box}>
      {/* Shows the required mark; the server checks it on publish, not on drafts. */}
      <UploadField {...props} field={{ ...props.field, required: true }} />
      <p className="cp-cover__error" role="alert">
        {error}
      </p>
    </div>
  )
}
