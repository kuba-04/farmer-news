// Data access goes through small interfaces (ports) so features do not depend
// on where the database runs. Resolvers, API routes and worker jobs get a
// `stores` object and never import Prisma or write SQL themselves.
//
//   stores.items  ItemStore   list, get, comment tree, create a draft, publish, edit, delete
//   stores.votes  VoteStore   toggle an upvote, which items a user upvoted
//   stores.users  UserStore   find by id, public key or name; create
//   stores.auth   AuthStore   one-time sign-in challenges and sessions
//
// Each adapter implements every port and must pass test/stores.contract.js:
//   api/stores/postgres  Postgres through Prisma (local Docker, Supabase or any hosted Postgres)
//   api/stores/memory    in memory, for fast unit tests
//
// Where Postgres runs is set by DATABASE_URL and DIRECT_URL only (see README).

let stores

export async function getStores () {
  if (!stores) {
    const { createPostgresStores } = await import('./postgres')
    const { default: prisma } = await import('./postgres/client')
    stores = createPostgresStores(prisma)
  }
  return stores
}

export { StoreConflictError } from './errors'
