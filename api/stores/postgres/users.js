import { Prisma } from '@prisma/client'
import { StoreConflictError } from '../errors'

// UserStore on Postgres. Names are citext, so "Jan" and "jan" are the same name.
export function createUserStore (prisma) {
  return {
    get: id => prisma.user.findUnique({ where: { id } }),
    getByPubkey: nostrPubkey => prisma.user.findUnique({ where: { nostrPubkey } }),
    getByName: name => prisma.user.findUnique({ where: { name } }),

    // throws StoreConflictError('name' or 'nostrPubkey') when either is taken
    async create ({ nostrPubkey, name, role = 'MEMBER' }) {
      try {
        return await prisma.user.create({ data: { nostrPubkey, name, role } })
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          const target = [].concat(err.meta?.target ?? []).join(',')
          throw new StoreConflictError(target.includes('name') && !target.includes('pubkey') ? 'name' : 'nostrPubkey')
        }
        throw err
      }
    }
  }
}
