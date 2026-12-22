import config from '@payload-config'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'no-store' } as const
const DB_CHECK_TIMEOUT_MS = 2500

async function databaseReachable(): Promise<boolean> {
  const payload = await getPayload({ config })
  // The PostgreSQL adapter exposes its pg pool. A single SELECT 1 is cheap and
  // proves the app can reach the database without leaking any error details.
  const db = payload.db as unknown as {
    pool?: { query: (sql: string) => Promise<unknown> }
  }
  if (!db.pool) return false
  await db.pool.query('SELECT 1')
  return true
}

export async function GET() {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('health check timed out')), DB_CHECK_TIMEOUT_MS)
    })
    const ok = await Promise.race([databaseReachable(), timeout])
    if (!ok) {
      return NextResponse.json({ ok: false, status: 'unavailable' }, { status: 503, headers: HEADERS })
    }
    return NextResponse.json({ ok: true, status: 'ok' }, { headers: HEADERS })
  } catch (error) {
    console.error('[health] database check failed.', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ ok: false, status: 'unavailable' }, { status: 503, headers: HEADERS })
  } finally {
    if (timer) clearTimeout(timer)
  }
}
