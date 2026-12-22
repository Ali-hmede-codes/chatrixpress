/**
 * Payload's `jobs.autoRun` cron is initialized lazily by getPayload calls that
 * pass `cron: true`. Next's Payload API/admin request helpers do that, but a
 * freshly started production server that only receives public page requests
 * would otherwise wait for the first API/admin request before scheduled
 * publish jobs start running. Initialize it once at server startup instead.
 *
 * `next build` skips instrumentation registration, so this does not require a
 * database at build time.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return

  try {
    const { getPayload } = await import('payload')
    const { default: config } = await import('@payload-config')
    await getPayload({ config, cron: true })
  } catch (error) {
    // Do not prevent the server from starting if the DB is temporarily down;
    // Payload will retry on the first API/admin request.
    console.error(
      '[instrumentation] Payload jobs runner was not initialized at startup; the first API/admin request will retry.',
      error instanceof Error ? error.message : 'unknown error',
    )
  }
}
