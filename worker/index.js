// Background jobs (pg-boss), as in stacker.news. Invoice checks and
// expiry arrive with paid posts.
import PgBoss from 'pg-boss'
import { getStores } from '@/api/stores'

// Jobs use the same stores as the API (api/stores), never Prisma directly.
export const JOBS = {
  heartbeat: async () => {
    console.log('[worker] heartbeat', new Date().toISOString())
  },
  // remove used-up sign-in challenges and expired sessions
  authCleanup: async () => {
    const stores = await getStores()
    const removed = await stores.auth.deleteExpired(new Date())
    if (removed) console.log('[worker] authCleanup removed', removed)
  }
}

async function main () {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')

  const boss = new PgBoss(process.env.DATABASE_URL)
  boss.on('error', err => console.error('[worker] pg-boss error', err))
  await boss.start()

  for (const [name, handler] of Object.entries(JOBS)) {
    await boss.work(name, handler)
  }
  await boss.schedule('heartbeat', '*/15 * * * *')
  await boss.schedule('authCleanup', '17 * * * *')

  console.log('[worker] started:', Object.keys(JOBS).join(', '))

  const stop = async () => {
    await boss.stop({ graceful: true })
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
