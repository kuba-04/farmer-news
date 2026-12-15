// VoteStore on Postgres: one upvote per user per item, counted on items.upvotes.
export function createVoteStore (prisma) {
  return {
    // add the user's upvote, or take it back; returns { voted, upvotes }
    async toggle (userId, itemId) {
      return prisma.$transaction(async tx => {
        const removed = await tx.vote.deleteMany({ where: { itemId, userId } })
        if (removed.count > 0) {
          await tx.$executeRaw`UPDATE items SET upvotes = GREATEST(upvotes - 1, 0) WHERE id = ${itemId}`
        } else {
          await tx.vote.create({ data: { itemId, userId } })
          await tx.$executeRaw`UPDATE items SET upvotes = upvotes + 1 WHERE id = ${itemId}`
        }
        const { upvotes } = await tx.item.findUnique({ where: { id: itemId }, select: { upvotes: true } })
        return { voted: removed.count === 0, upvotes }
      })
    },

    // the ids among itemIds that the user upvoted
    async votedItemIds (userId, itemIds) {
      if (itemIds.length === 0) return []
      const votes = await prisma.vote.findMany({
        where: { userId, itemId: { in: itemIds } },
        select: { itemId: true }
      })
      return votes.map(v => v.itemId)
    }
  }
}
