import type { CollectionConfig, Field } from 'payload'

import {
  adminFieldOnly,
  adminOnly,
  isAdminUser,
  isStaffUser,
  roleFieldUpdate,
  selfOrAdminField,
  usersRead,
  usersUpdate,
} from '../access'
import {
  enforceUserRoleRules,
  protectUserDelete,
  purgeAuthorPublicAfterChange,
  purgeAuthorPublicAfterDelete,
} from '../hooks/users'

const PUBLIC_PROFILE_FIELDS = new Set(['jobTitle', 'bio', 'avatar'])

function withPublicProfileFields(fields: Field[]): Field[] {
  const primary = fields.filter(
    (field) => !('name' in field) || !PUBLIC_PROFILE_FIELDS.has(String(field.name)),
  )
  const profile = fields.filter(
    (field) => 'name' in field && PUBLIC_PROFILE_FIELDS.has(String(field.name)),
  )
  return [
    ...primary,
    {
      type: 'collapsible',
      label: 'الملف الشخصي',
      admin: {
        initCollapsed: false,
        description: 'صورتك ونبذتك والمسمى التحريري — تظهر في صفحة الكاتب وبطاقات الكتّاب.',
      },
      fields: profile,
    },
  ]
}

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'مستخدم',
    plural: 'المستخدمون',
  },
  auth: {
    tokenExpiration: 8 * 60 * 60,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    useSessions: true,
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role', 'jobTitle', 'updatedAt'],
    components: {
      beforeListTable: [
        {
          path: '@/components/admin/UserGallery',
          exportName: 'UserGallery',
        },
      ],
    },
    group: 'الإدارة',
    description:
      'حسابات فريق التحرير. مسؤول: صلاحيات كاملة. كاتب: يحرر مقالاته وقصصه، ويدير الأخبار العاجلة، ويعدّل ملفه الشخصي.',
  },
  access: {
    admin: ({ req }) => isStaffUser(req.user),
    create: async ({ req }) => {
      if (isAdminUser(req.user)) return true
      // Bootstrap only: when the users table is empty anyone may create the first admin.
      const total = await req.payload.count({ collection: 'users', overrideAccess: true, req })
      return total.totalDocs === 0
    },
    read: usersRead,
    update: usersUpdate,
    delete: adminOnly,
    readVersions: adminOnly,
  },
  hooks: {
    beforeChange: [enforceUserRoleRules],
    beforeDelete: [protectUserDelete],
    afterChange: [purgeAuthorPublicAfterChange],
    afterDelete: [purgeAuthorPublicAfterDelete],
  },
  fields: withPublicProfileFields([
    {
      name: 'name',
      type: 'text',
      label: 'الاسم الظاهر',
      required: true,
      maxLength: 120,
      admin: {
        description: 'يظهر بجانب المقالات التي يكتبها هذا المستخدم.',
      },
    },
    {
      name: 'role',
      type: 'select',
      label: 'الدور',
      required: true,
      defaultValue: 'author',
      index: true,
      saveToJWT: true,
      options: [
        { label: 'مسؤول', value: 'admin' },
        { label: 'كاتب', value: 'author' },
      ],
      access: {
        update: roleFieldUpdate,
      },
      admin: {
        description: 'المسؤول ينشر ويعدّل الإعدادات. الكاتب ينشئ مقالات ومسودات فقط.',
      },
    },
    {
      name: 'jobTitle',
      type: 'text',
      label: 'المسمى التحريري',
      maxLength: 120,
      access: {
        create: adminFieldOnly,
        update: selfOrAdminField,
      },
      admin: {
        description: 'يظهر في صفحة الكاتب وبطاقات الكتّاب.',
      },
    },
    {
      name: 'bio',
      type: 'textarea',
      label: 'نبذة عن الكاتب',
      maxLength: 600,
      access: {
        create: adminFieldOnly,
        update: selfOrAdminField,
      },
      admin: {
        description: 'نبذة قصيرة تظهر في صفحة الكاتب.',
      },
    },
    {
      name: 'avatar',
      type: 'relationship',
      relationTo: 'media',
      label: 'الصورة الشخصية',
      access: {
        create: adminFieldOnly,
        update: selfOrAdminField,
      },
      admin: {
        description: 'صورة مربعة اختيارية لصفحة الكاتب.',
      },
    },
  ]),
}
