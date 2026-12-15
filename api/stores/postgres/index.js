import { createItemStore } from './items'
import { createVoteStore } from './votes'
import { createUserStore } from './users'
import { createAuthStore } from './auth'

// Postgres adapter for every port (see api/stores/index.js). It works with any
// Postgres 16 that has the citext and ltree extensions: Docker locally,
// Supabase, or another hosted Postgres.
export function createPostgresStores (prisma) {
  return {
    items: createItemStore(prisma),
    votes: createVoteStore(prisma),
    users: createUserStore(prisma),
    auth: createAuthStore(prisma)
  }
}
