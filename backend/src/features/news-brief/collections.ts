import type { Access, CollectionConfig } from 'payload'

import { adminFieldOnly, isAdminUser, noone } from '../../access'

/** Readers see finished briefs; checks that found nothing are for admins. */
const readBriefs: Access = ({ req }) =>
  isAdminUser(req.user) ? true : { count: { greater_than: 0 } }

/**
 * One row per brief, written only by the server (ADR-0038). `items` is a copy
 * of the headlines, so a brief does not change when they are edited or expire.
 */
export const NewsBriefs: CollectionConfig = {
  slug: 'news-briefs',
  labels: { singular: 'موجز', plural: 'موجزات الأخبار' },
  admin: { hideAPIURL: true, hidden: true },
  access: { read: readBriefs, create: noone, update: noone, delete: noone },
  fields: [
    { name: 'trigger', type: 'select', required: true, options: ['auto', 'manual'] },
    { name: 'count', type: 'number', required: true, index: true },
    { name: 'items', type: 'json', required: true },
    {
      // Every row the brief was made from, also after an admin removes one.
      name: 'sourceIds',
      type: 'json',
      required: true,
      access: { read: adminFieldOnly },
    },
  ],
}
