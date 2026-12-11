export const LIMIT = 30

// Placeholder list. The stacker.news ranking (hot, new, top) and cursor
// pagination are ported in the "Posts and comments" milestone.
export function orderBy (sort) {
  switch (sort) {
    case 'TOP':
      return [{ upvotes: 'desc' }, { createdAt: 'desc' }]
    case 'NEW':
    case 'HOT':
    default:
      return [{ createdAt: 'desc' }]
  }
}

export default {
  Query: {
    items: async (parent, { sort }, { models }) => {
      const items = await models.item.findMany({
        where: { parentId: null, deletedAt: null },
        orderBy: orderBy(sort),
        take: LIMIT,
        include: { user: true }
      })
      return { cursor: null, items }
    },
    item: async (parent, { id }, { models }) => {
      const itemId = Number(id)
      if (!Number.isSafeInteger(itemId)) return null
      return models.item.findFirst({
        where: { id: itemId, deletedAt: null },
        include: { user: true }
      })
    }
  },
  Item: {
    user: (item, args, { models }) =>
      item.user ?? models.user.findUnique({ where: { id: item.userId } }),
    // Simple version for the demo; the stacker.news comment tree with
    // ranking and depth limits replaces it in "Posts and comments".
    comments: (item, args, { models }) => {
      if (item.parentId) return []
      return models.item.findMany({
        where: { rootId: item.id, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        include: { user: true }
      })
    }
  }
}
