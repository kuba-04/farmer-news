import { Prisma } from '@prisma/client'

// Ranking for posts and replies. stacker.news ranks by sats spent and zapped;
// Farmer News has free upvotes, so "hot" is a Hacker News style score: points
// (plus a little for discussion) that decay with age. `at` is the cursor time,
// so every page of one listing is ranked against the same moment.
// Hacker News uses 1.8; a smaller community posts less, so posts decay slower here
export const HOT_GRAVITY = 1.5

export function hotScoreSql (at) {
  return Prisma.sql`(items.upvotes + items.ncomments * 0.25 + 1) /
    POWER(GREATEST(EXTRACT(EPOCH FROM (${at}::timestamp - items.created_at)), 0) / 3600 + 2, ${HOT_GRAVITY})`
}

// the same score in JS, used by tests and to explain the order
export function hotScore ({ upvotes, ncomments, createdAt }, at = new Date()) {
  const hours = Math.max((at - new Date(createdAt)) / 1000, 0) / 3600
  return (upvotes + ncomments * 0.25 + 1) / Math.pow(hours + 2, HOT_GRAVITY)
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
