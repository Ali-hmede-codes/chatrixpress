/**
 * First-admin bootstrap for a fresh production database.
 *
 * Existing users are never modified or removed. On an empty users collection,
 * creates the first admin from ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD.
 * Run from the migrator image after migrations:
 *   npm run bootstrap:admin
 */

import { getPayload } from 'payload'

import config from './payload.config'

const run = async (): Promise<void> => {
  if (!process.env.DATABASE_URI) {
    throw new Error('DATABASE_URI is required for admin bootstrap.')
  }

  const payload = await getPayload({ config })
  const total = await payload.count({ collection: 'users', overrideAccess: true })

  if (total.totalDocs > 0) {
    payload.logger.info('[bootstrap-admin] users already exist; leaving accounts untouched.')
    process.exit(0)
  }

  const email = (process.env.ADMIN_EMAIL || '').trim()
  const password = process.env.ADMIN_PASSWORD || ''
  const name = (process.env.ADMIN_NAME || 'مدير الموقع').trim() || 'مدير الموقع'

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required to create the first admin.')
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.')
  }

  await payload.create({
    collection: 'users',
    data: {
      name,
      email,
      password,
      role: 'admin',
    },
    overrideAccess: true,
  })

  payload.logger.info(`[bootstrap-admin] created first admin (${email}).`)
  process.exit(0)
}

run().catch((error) => {
  console.error('[bootstrap-admin] failed:', error instanceof Error ? error.message : error)
  process.exit(1)
})
