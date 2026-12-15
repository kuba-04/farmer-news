import { Prisma } from '@prisma/client'
import { HOT_GRAVITY } from '@/api/item/ranking'

// SQL for the orders in api/item/ranking.js. `at` is the cursor time, so every
// page of one listing is ranked against the same moment.
export function hotScoreSql (at) {
  return Prisma.sql`(items.upvotes + items.ncomments * 0.25 + 1) /
    POWER(GREATEST(EXTRACT(EPOCH FROM (${at}::timestamp - items.created_at)), 0) / 3600 + 2, ${HOT_GRAVITY})`
}

export function orderBySql (sort, at) {
  switch (sort) {
    case 'NEW':
      return Prisma.sql`items.created_at DESC, items.id DESC`
    case 'TOP':
      return Prisma.sql`items.upvotes DESC, items.ncomments DESC, items.created_at DESC, items.id DESC`
    case 'HOT':
    default:
      return Prisma.sql`${hotScoreSql(at)} DESC, items.id DESC`
  }
}
