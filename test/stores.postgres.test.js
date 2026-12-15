// The store contract on a real Postgres. Runs when DATABASE_URL is set (CI
// applies the migrations first); skipped otherwise.
import { storeContract } from './stores.contract.js'

const enabled = Boolean(process.env.DATABASE_URL)
let prisma

storeContract('postgres', {
  skip: !enabled && 'DATABASE_URL not set',
  async setup () {
    prisma = (await import('@/api/stores/postgres/client')).default
    const { createPostgresStores } = await import('@/api/stores/postgres')
    return createPostgresStores(prisma)
  },
  async teardown ({ userIds }) {
    // replies first: items reference their parents
    await prisma.$executeRaw`DELETE FROM items WHERE "userId" = ANY(${userIds}) AND "parentId" IS NOT NULL`
    await prisma.$executeRaw`DELETE FROM items WHERE "parentId" IN (SELECT id FROM items WHERE "userId" = ANY(${userIds}))`
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await prisma.$disconnect()
  }
})
